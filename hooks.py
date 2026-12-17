"""Version-pinned Craft 0.16.4 ChatDisplay -> InputContainer -> FreeFormInput hook."""
from hashlib import sha256
from pathlib import Path

# Use the source messages. turn-utils can promote intermediate activity to a
# response after processing stops, which is inappropriate for spoken replies.
CHAT = """
voiceMessages:t.messages,voiceLoading:V,
"""
# FreeFormInput locals: E=sessionId, Pe=isFocusedPanel, a=isProcessing,
# He=input, ke=setInput, kt=syncToParent, Ra=submitMessage, Ze=richInputRef.
HOOK = """
const voiceAnchor=u.useRef(null),voiceOwner=u.useRef(null);
const voiceActive=!!(voiceMessages&&Pe&&E&&!Le&&!n&&!voiceLoading);
const voiceBusy=!!a,voiceSendable=!(voiceBusy||D||fe||Ce.length||K.length||qo);
const voiceReply=u.useMemo(()=>{
  if(voiceBusy || !voiceMessages)return null;
  const msg=voiceMessages.findLast(m=>['assistant','user','error'].includes(m.role));
  return msg?.role==='assistant' && msg.id && !msg.isStreaming && !msg.isIntermediate &&
    !msg.isPending && typeof msg.content==='string' ? msg : null;
},[voiceMessages,voiceBusy]);
u.useLayoutEffect(()=>{
  if(!voiceActive)return;
  const owner={};voiceOwner.current=owner;
  return ()=>{
    voiceOwner.current=null;
    if(window.craftVoiceOwner===owner){
      window.craftVoiceOwner=null;
      window.craftVoiceBind?.(null);
    }
  };
},[voiceActive,E]);
u.useLayoutEffect(()=>{
  if(!voiceActive || !voiceAnchor.current)return;
  const owner=voiceOwner.current;
  window.craftVoiceOwner=owner;
  const live=()=>owner===window.craftVoiceOwner && owner===voiceOwner.current &&
    owner.binding===binding && voiceAnchor.current?.isConnected;
  const last=voiceMessages.findLast(m=>['assistant','user','error'].includes(m.role));
  const question=voiceMessages.findLast(m=>m.role==='user'&&!m.isQueued);
  const binding={
    question:question?.content,questionId:question?.id,
    failed:last?.role==='error',
    partial:voiceBusy&&last?.role==='assistant'&&!last.isIntermediate&&typeof last.content==='string'?last.content:'',
    anchor:voiceAnchor.current,sessionId:E,busy:voiceBusy,draft:He,canSend:voiceSendable,
    replyId:voiceReply?.id??null,replyText:voiceReply?.content??'',
    setDraft(text){
      if(!live()||typeof text!=='string')return false;
      ke(text);kt(text);
      requestAnimationFrame(()=>{
        if(document.hasFocus() && voiceOwner.current===owner && owner.binding.draft===text){
          Ze.current?.focus();
          Ze.current?.setSelectionRange(text.length,text.length);
        }
      });
      return true;
    },
    async send(text,image,valid){
      if(!live()||!voiceSendable||typeof text!=='string'||!text.trim()||
          He.trim()||text.trimStart().startsWith('/'))return false;
      let files=Ce;
      if(image){
        if(!image.startsWith('data:image/png;base64,'))return false;
        const bytes=Uint8Array.from(atob(image.split(',')[1]),c=>c.charCodeAt(0));
        const file=new File([bytes],'voice-context.png',{type:'image/png'});
        const attachment=await ZL(file,file.name);
        if(!attachment || !live() || !valid())return false;
        files=[attachment];
      }
      if(!Ra(text,files))return false;
      owner.binding=null;
      return true;
    }
  };
  owner.binding=binding;
  window.craftVoiceBind?.(binding);
},[voiceActive,E,voiceBusy,voiceSendable,voiceReply,voiceMessages,He,Ra,kt,Ze]);
""".replace('owner.binding.draft','owner.binding?.draft')


def patch(renderer: Path):
    path = renderer / 'assets/FileLinkActionMenu-BHYfoT2b.js'
    data = path.read_bytes()
    if sha256(data).hexdigest() != 'ec3ec499ee6e5758d4cdf3e7697c0fd172627d115c446cf21e205d534530ca93':
        raise ValueError('Expected the original Craft 0.16.4 renderer')
    js = data.decode()
    # Every original call to Ra() supplies no argument. Keep that default
    # and use the same validation, mention resolution and cleanup for speech.
    # Project only the visible text. Keep provider messages and stored history intact.
    changes = [
        ('const n=vT(t.content);if(n){const a=n.slice(0,50)', 'const n=vT(window.turnkitPreview?.(t.content)??t.content);if(n){const a=n.slice(0,50)'),
        ('if(e.preview){const t=vT(e.preview);', 'if(e.preview){const t=vT(window.turnkitPreview?.(e.preview)??e.preview);'),
        ('if(!n)return null;const a=vT(n);if(!a)return null;const s=Mu(e)', 'if(!n)return null;const a=vT(window.turnkitPreview?.(n)??n);if(!a)return null;const s=Mu(e)'),
        ('className:Jr.userMessagePadding,children:o.jsx(wB,{message:ue.message,',
         'className:_(Jr.userMessagePadding,window.turnkitTopic?.(ue.message.content)&&"turnkit-round"),children:o.jsx(wB,{message:window.turnkitTopic?.(ue.message.content)?{...ue.message,content:window.turnkitTopic(ue.message.content)}:ue.message,'),
        ('isAnyMatch:Ve,children:o.jsx(tX,{sessionId:t.id,',
         'isAnyMatch:Ve,className:!ue.activities.length&&Ea[h1+Te-1]?.type==="user"&&window.turnkitTopic?.(Ea[h1+Te-1].message.content)?"turnkit-round":"",children:o.jsx(tX,{sessionId:t.id,'),
        ('inputProps:{placeholder:F,previousPermissionMode:M', 'inputProps:{'+CHAT+'placeholder:F,previousPermissionMode:M'),
        ('function JUe({onConsoleSnippetPaste:e','function JUe({voiceMessages,voiceLoading,onConsoleSnippetPaste:e'),
        ('Ra=u.useCallback(()=>{if(!(He.trim()', 'Ra=u.useCallback((voiceText=He,voiceFiles=Ce)=>{const He=voiceText,Ce=voiceFiles;if(!(He.trim()'),
        ('return o.jsxs("form",{onSubmit:m1', HOOK+'return o.jsxs("form",{onSubmit:m1'),
        ('o.jsxs("div",{className:"relative shrink-0","data-composer-actions":!0',
         'o.jsx("div",{ref:voiceAnchor,"data-craft-voice":"",className:"shrink-0"}),o.jsxs("div",{className:"relative shrink-0","data-composer-actions":!0')
    ]
    for old,new in changes:
        if js.count(old) != 1:
            raise ValueError(f'Expected exactly one {old}')
        js = js.replace(old,new)
    path.write_text(js)
