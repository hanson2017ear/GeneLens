"""Offline checks for the local inference service. No model, network or user DB required."""
import io
import json
import sys
import unittest
from email.message import Message
from itertools import chain,repeat
from pathlib import Path
from types import SimpleNamespace
from unittest.mock import Mock, patch

sys.path.insert(0,str(Path(__file__).resolve().parents[1]))
import start as app


class RuntimeTest(unittest.TestCase):
    def replace(self, obj, name, *args, **kwargs):
        p = patch.object(obj,name,*args,**kwargs)
        self.addCleanup(p.stop)
        return p.start()

    def setUp(self):
        # Stand-ins let model discovery exercise file-size checks on all platforms.
        self.replace(app,'RUNTIME',app.ROOT)
        self.replace(app,'BIN',app.ROOT/'start.py')
        self.replace(app,'MODELS',{
            mode:(entry[0],'',filename,(app.ROOT/filename).stat().st_size,'')
            for (mode,entry),filename in zip(app.MODELS.items(),('start.py','get_model.py'))
        })
        self.memory = self.replace(app,'memory_mb',return_value=(4096,4096))
        self.spawn = self.replace(app.subprocess,'Popen')
        self.spawn.return_value.poll.return_value = None
        self.replace(app.socket,'socket').return_value.__enter__.return_value.getsockname.return_value = (app.ADDRESS,9999)
        self.replace(app.threading,'Timer',side_effect=lambda *args:Mock())
        self.requests = []
        self.replace(app.local,'open',side_effect=self.reply)
        self.addCleanup(app.release_model)

    def reply(self,request,timeout):
        self.assertGreater(timeout,0)
        state = app.model_status()
        if isinstance(request,str):
            self.assertEqual(state['phase'],'loading')
            self.assertEqual(state['loaded'],'')
            response = io.BytesIO()
            response.status = 200
            return response
        self.assertEqual(state['phase'],'generating')
        self.assertEqual(state['loaded'],state['mode'])
        self.requests.append(json.loads(request.data))
        return io.BytesIO(b'{"choices":[{"message":{"content":"answer"},"finish_reason":"stop"}]}')

    def test_cache_is_exact_and_bounded(self):
        self.replace(app,'CACHE_LIMIT',2)
        q = {'mode':'lite','prompt':'question + annotation A'}
        self.assertFalse(app.infer(q)['cached'])
        self.assertTrue(app.infer(q)['cached'])
        self.assertFalse(app.infer({**q,'route':True})['cached'])
        self.assertIn('grammar',self.requests[-1])
        self.assertTrue(app.infer(q)['cached'])
        self.assertFalse(app.infer({**q,'prompt':'question + annotation B'})['cached'])
        self.assertFalse(app.infer({**q,'route':True})['cached'])
        self.assertEqual(len(app.answer_cache),2)
        self.assertEqual(len(self.requests),4)
        self.assertEqual(self.spawn.call_count,1)

    def test_fallback_never_masks_recovery(self):
        q = {'mode':'plus','prompt':'question'}
        failed = Mock()
        failed.poll.return_value = 1
        self.spawn.side_effect = chain([failed],repeat(self.spawn.return_value))
        first = app.infer(q)
        self.assertEqual((first['mode'],first['fallback'],first['cached']),('lite',True,False))
        self.assertFalse(app.infer({**q,'mode':'lite'})['cached'])
        second = app.infer(q)
        self.assertEqual((second['mode'],second['fallback'],second['cached']),('plus',False,False))
        self.assertTrue(app.infer(q)['cached'])
        self.assertFalse(app.infer({'prompt':'question'})['cached'])
        self.memory.return_value = (200,500)
        auto = app.infer({'prompt':'question'})
        self.assertEqual((auto['mode'],auto['cached']),('lite',False))

    def test_study_route_and_windows_headroom(self):
        self.memory.return_value = (1600,4100)
        with patch.object(app.os,'name','nt'):
            self.assertEqual(app.model_status()['recommended'],'plus')
            self.memory.return_value = (1600,1200)
            self.assertEqual(app.model_status()['recommended'],'lite')
        app.infer({'prompt':'classify this question','route':'study'})
        self.assertIn('"changes"',self.requests[-1]['grammar'])
        self.assertIn('"limits"',self.requests[-1]['grammar'])

    def test_timeouts_and_incomplete_answers_are_not_cached(self):
        self.replace(app,'REQUEST_SECONDS',0)
        with self.assertRaises(TimeoutError):
            app.infer({'prompt':'test'})
        self.spawn.assert_not_called()
        app.REQUEST_SECONDS = 110
        self.replace(app,'model_url',return_value='http://127.0.0.1:9999')
        failed = io.BytesIO(b'{"choices":[{"message":{"content":"unfinished"},"finish_reason":"length"}]}')
        app.local.open.side_effect = [failed,TimeoutError()]
        with self.assertRaises(TimeoutError):
            app.infer({'prompt':'test'})
        self.assertFalse(app.answer_cache)
        self.assertEqual(app.model_status()['phase'],'idle')
        self.assertEqual(app.model_status()['loaded'],'')

    def test_idle_unload_and_manual_release(self):
        q = {'mode':'lite','prompt':'test'}
        app.infer(q)
        old_timer = app.idle_timer
        app.infer({'mode':'lite','prompt':'other'})
        old_timer.cancel.assert_called_once()
        timer = self.replace(app.threading,'current_thread',return_value=old_timer)
        app.idle_stop()
        self.assertEqual(app.model_status()['loaded'],'lite')
        timer.return_value = app.idle_timer
        app.idle_stop()
        self.assertEqual(app.model_status()['loaded'],'')
        self.assertTrue(app.infer(q)['cached'])
        self.assertEqual(self.spawn.call_count,1)
        self.assertEqual(app.release_model()['loaded'],'')
        self.assertFalse(app.infer(q)['cached'])

    def test_status_and_stop_endpoints_while_busy(self):
        headers = Message()
        headers['Host'] = f'{app.ADDRESS}:{app.PORT}'
        headers['Content-Type'] = 'application/json'
        headers['Content-Length'] = '2'
        req = SimpleNamespace(path='/api/model/status',headers=headers,json_out=Mock())
        self.replace(app,'saved',side_effect=AssertionError('Status read personal edits'))
        app.infer({'prompt':'test'})
        with app.model_lock:
            app.Handler.do_GET(req)
            body, = req.json_out.call_args.args
            self.assertNotIn('edits',body)
            self.assertEqual(body['loaded'],'plus')
            req.path,req.rfile = '/api/model/stop',io.BytesIO(b'{}')
            app.Handler.do_POST(req)
            self.assertEqual(req.json_out.call_args.args[1],409)
            self.spawn.return_value.terminate.assert_not_called()
        req.rfile = io.BytesIO(b'{}')
        app.Handler.do_POST(req)
        body, = req.json_out.call_args.args
        self.assertEqual((body['ok'],body['loaded']),(True,''))
        self.spawn.return_value.terminate.assert_called_once()
        self.assertFalse(app.answer_cache)


if __name__=='__main__':
    unittest.main()
