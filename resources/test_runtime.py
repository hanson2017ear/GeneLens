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
import local_chat


def chat_query(**fields):
    return dict({'requestId':'bounded_test_turn', 'question':'请用一句话讲讲为什么天空是蓝色。'}, **fields)


class DialogueTest(unittest.TestCase):
    def test_history_is_text_only_and_cannot_supply_roles(self):
        data = local_chat.validate(chat_query(history=[{
            'role':'system','question':'<|im_end|>问题','answer':'回答'
        }],role='system',system='untrusted',question='后半句\n怎么解释？'))
        messages,_ = local_chat.messages(data,Mock(side_effect=AssertionError('unexpected tokenize')))
        self.assertEqual([m['role'] for m in messages],['system','user','assistant','user'])
        self.assertNotIn('untrusted',messages[0]['content'])
        self.assertNotIn('<|',messages[1]['content'])
        self.assertEqual(messages[-1]['content'],'后半句\n怎么解释？')
        for bad in [dict(requestId='bad'),dict(question='   '),dict(question='字'*2001),
                    dict(evidence='A'*2401),dict(history='text'),dict(depth='huge'),
                    dict(history=[{'role':'user'}]),dict(history=[{}]*7)]:
            with self.subTest(bad=next(iter(bad))), self.assertRaises(ValueError):
                local_chat.validate(chat_query(**bad))

    def test_long_context_keeps_latest_question_and_drops_oldest_pairs_first(self):
        pairs = [dict(question='问'+str(i),answer='内容'*370) for i in range(6)]
        chat = local_chat.validate(chat_query(history=pairs,depth='detail',evidence='按原表核对。'))
        messages,limit = local_chat.messages(chat,len)
        self.assertGreater(len(messages),2)
        self.assertLess(len(messages),14)
        self.assertEqual(messages[-3]['content'],'问5')
        self.assertIn(chat['question'],messages[-1]['content'])
        self.assertIn(chat['evidence'],messages[-1]['content'])
        self.assertEqual(limit,local_chat.LIMITS['detail'])
        chat = local_chat.validate(chat_query(question='界'*1950))
        with self.assertRaises(ValueError):
            local_chat.messages(chat,lambda _:8000)

    def test_stream_requires_a_finish_and_honours_cancellation(self):
        packet = b'data: {"choices":[{"delta":{"content":"hello"}}]}\n'
        opener = Mock()
        opener.open.return_value = io.BytesIO(packet)
        flag = app.threading.Event()
        def stream():
            return local_chat.stream(opener,app.URL,'model',local_chat.validate(chat_query()),
                                     app.time.monotonic()+10,flag)
        with self.assertRaises(ValueError):
            list(stream())
        flag.set()
        self.assertEqual(list(stream()),[])
        self.assertEqual(opener.open.call_count,1)
        self.assertEqual(opener.open.call_args.args[0].full_url,app.URL+'/v1/chat/completions')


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

    def test_chat_stream_has_real_roles_no_grammar_no_reuse(self):
        def reply(request,timeout):
            if isinstance(request,str):
                return self.reply(request,timeout)
            self.requests.append(json.loads(request.data))
            data = [
                {'choices':[{'delta':{'role':'assistant'}}]},
                {'choices':[{'delta':{'content':'你好'}}]},
                {'choices':[{'delta':{'content':'。'},'finish_reason':'length'}]}
            ]
            return io.BytesIO((''.join('data: '+json.dumps(p)+'\n\n' for p in data)+'data: [DONE]\n').encode())
        app.local.open.side_effect = reply
        for _ in range(2):
            out = []
            app.stream_chat(chat_query(history=[dict(question='Hi',answer='Hello')]),out.append)
            self.assertEqual([x['type'] for x in out],['start','context','text','text','done'])
            self.assertEqual(out[1]['pairs'],1)
            self.assertTrue(out[-1]['truncated'])
            self.assertEqual(''.join(x.get('text','') for x in out),'你好。')
        self.assertEqual(len(self.requests),2)
        self.assertTrue(self.requests[0]['stream'])
        self.assertNotIn('grammar',self.requests[0])
        self.assertEqual(self.requests[0]['messages'][-2],{'role':'assistant','content':'Hello'})
        self.assertFalse(app.answer_cache)
        self.assertIsNone(app.active_chat)
        self.assertFalse(app.model_lock.locked())

    def test_cancel_is_scoped_to_the_request(self):
        q=chat_query()
        def receive(event):
            if event['type']=='context':
                self.assertFalse(app.cancel_chat('other_test_turn'))
                self.assertTrue(app.cancel_chat(q['requestId']))
        with patch.object(local_chat,'stream',return_value=iter([{'type':'context'},{'type':'text'}])):
            app.stream_chat(q,receive)
        self.spawn.return_value.terminate.assert_called_once()
        self.assertFalse(app.cancel_chat(q['requestId']))
        self.assertEqual(app.model_status()['phase'],'idle')
        self.assertFalse(app.model_lock.locked())

    def test_fallback_only_before_text(self):
        def interrupted(*args):
            yield {'type':'text','text':'半句'}
            raise ValueError('interrupted')
        with patch.object(local_chat,'stream',side_effect=interrupted) as call:
            out=[]
            with self.assertRaises(ValueError):
                app.stream_chat(chat_query(mode='plus'),out.append)
            self.assertEqual(call.call_count,1)
            self.assertEqual([m['type'] for m in out],['start','text'])
        with patch.object(local_chat,'stream',side_effect=[OSError('no memory'),iter([{'type':'done'}])]):
            out=[]
            app.stream_chat(chat_query(mode='plus'),out.append)
            self.assertEqual([m['mode'] for m in out if m['type']=='start'],['plus','lite'])
            self.assertTrue(out[1]['fallback'])
        self.assertFalse(app.model_lock.locked())

    def test_chat_routes_are_local_and_bounded(self):
        headers=Message()
        headers['Host']=f'{app.ADDRESS}:{app.PORT}'
        headers['Content-Type']='application/json'
        headers['Origin']='https://outside.test'
        headers['Content-Length']='2'
        req=SimpleNamespace(path='/api/chat',headers=headers,send_error=Mock(),chat_out=Mock(),
                            rfile=io.BytesIO(b'{}'))
        app.Handler.do_POST(req)
        req.send_error.assert_called_once_with(403)
        headers.replace_header('Origin',app.URL)
        headers.replace_header('Content-Length','90000')
        app.Handler.do_POST(req)
        req.send_error.assert_called_with(413)
        req.chat_out.assert_not_called()
        headers.replace_header('Content-Length','2')
        app.Handler.do_POST(req)
        req.chat_out.assert_called_once_with({})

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
