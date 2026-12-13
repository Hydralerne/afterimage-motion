import {publish,snapshot} from './message-codec.js'

export function setupSharing(source,view){
  const $=id=>document.getElementById(id)
  const dialog=$('sharing'), status=$('linkStatus'), input=$('shareLink')
  let last, busy=false, confirmTimer, copyTimer
  function copyLabel(done) {
    $('copyLink').querySelector('span').textContent=done?'Copied!':'Copy link'
    $('copyLink').querySelector('use').setAttribute('href',done?'#i-check':'#i-copy')
  }
  function resetDelete(){
    clearTimeout(confirmTimer)
    $('deleteLink').textContent='Delete link'
    confirmTimer=null
  }
  async function showLink(){
    if(busy||source.mode==='media')return
    if(source.mode==='text'&&!source.words.trim()){
      $('words').focus()
      $('words').reportValidity()
      return
    }
    $('shareTitle').textContent=source.mode==='shape'?'Share a shape':'Share a message'
    status.textContent='Creating your link…'
    $('linkReady').hidden=$('retryShare').hidden=true
    input.value=''
    resetDelete()
    copyLabel(false)
    if(!dialog.open)dialog.showModal()
    if(location.protocol==='file:'||!crypto.subtle){
      status.textContent='Open the editor on HTTPS or localhost to create a share link.'
      return
    }
    busy=true
    try{
      await document.fonts.ready
      if(source.mode==='text') {
        view.key=''
        view.silhouette(source,0)
        if(!view.bits.some(Boolean)){
          status.textContent='No visible letters. Try a shorter message or smaller pixels.'
          return
        }
      }
      const data=snapshot(source,view.bits)
      const same=last && last.expires>Date.now() && data.length===last.data.length && data.every((n,i)=>last.data[i]===n)
      if(!same)last={...await publish(data),data}
      input.value=last.url
      status.textContent='Send this link to watch the message in motion.'
      $('expiry').textContent='Expires '+new Date(last.expires).toLocaleDateString(undefined,{month:'short',day:'numeric'})
      $('linkReady').hidden=false
      $('sendLink').hidden=!navigator.share
      if(dialog.open)$('copyLink').focus()
    }catch(error){
      status.textContent=error.message==='rate'?'Too many links. Try again in a minute.':'Couldn’t create your link. Check the connection and try again.'
      $('retryShare').hidden=false
    }finally{busy=false}
  }
  $('share').onclick=$('retryShare').onclick=showLink
  input.onclick=()=>input.select()
  $('copyLink').onclick=async()=>{
    try{
      await navigator.clipboard.writeText(input.value)
      clearTimeout(copyTimer)
      copyLabel(true)
      copyTimer=setTimeout(()=>copyLabel(false),2200)
    }catch{
      input.focus()
      input.select()
      status.textContent='Select Copy on your device to copy this link.'
    }
  }
  $('sendLink').onclick=async()=>{
    try{await navigator.share({title:'Afterimage',url:input.value})}
    catch(error){if(error.name!=='AbortError')status.textContent='Copy the link and send it in your messaging app.'}
  }
  $('deleteLink').onclick=async()=>{
    if(!last||busy)return
    if(!confirmTimer){
      $('deleteLink').textContent='Confirm deletion'
      confirmTimer=setTimeout(resetDelete,5000)
      return
    }
    resetDelete()
    busy=true
    try{
      const result=await fetch(last.endpoint,{method:'DELETE',headers:{Authorization:'Bearer '+last.secret},credentials:'omit'})
      if(!result.ok && result.status!==404)throw new Error()
      $('linkReady').hidden=true
      input.value=''
      last=null
      status.textContent='Link deleted. It can no longer be opened.'
    }catch{status.textContent='Couldn’t delete this link. Please try again.'}
    finally{busy=false}
  }
}
