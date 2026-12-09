(function () {
  'use strict';
  var nextId = 0, pending = Object.create(null), activeChat = null, voiceOn = false;
  var body = document.body;
  var isDashboard = !!document.getElementById('app');
  var input = document.getElementById('q');

  function toast(message) {
    var e = document.getElementById('toast');
    if (!e) return;
    e.textContent = String(message || '');
    e.className = 'on';
    clearTimeout(toast.timer);
    toast.timer = setTimeout(function () { e.className = ''; }, 2800);
  }
  function request(method, data) {
    return new Promise(function (resolve) {
      if (!window.neoBridge) { resolve({ok:false,error:'NEO connection is not ready.'}); return; }
      var req = String(++nextId);
      var timer=setTimeout(function(){if(!pending[req])return;delete pending[req];resolve({ok:false,error:'This request timed out. Check the service or try again.'});},120000);
      pending[req] = function(result){clearTimeout(timer);resolve(result);};
      try { window.neoBridge.call(JSON.stringify({req:req,method:method,data:data || {}})); }
      catch (error) { clearTimeout(timer);delete pending[req];resolve({ok:false,error:String(error)}); }
    });
  }
  function setState(state) {
    var clean = String(state || 'IDLE').toLowerCase();
    if (typeof window.setS==='function') window.setS(clean); else body.setAttribute('data-s', clean);
    var label = document.getElementById('stx');
    if (label) label.textContent = ({idle:'NEO · ready',listening:'Listening…',thinking:'Thinking…',working:'Working…',speaking:'Speaking…',offline:'NEO · offline'})[clean] || clean;
  }
  function showChat() {
    if (isDashboard && typeof window.go === 'function') window.go('chat');
    if (!isDashboard) {
      var neo = document.getElementById('neo');
      if (neo) neo.classList.add('open');
      if (typeof window.go === 'function') window.go('chat');
    }
  }
  function addChatPair(text) {
    showChat();
    if (isDashboard && Array.isArray(window.MS)) {
      window.MS.push([String(text), 'me'], ['', 'ai']);
      window.go('chat');
      return {set:function(value){window.MS[window.MS.length-1][0]=String(value);window.go('chat');}, index:window.MS.length-1};
    }
    if (Array.isArray(window.CH)) {
      window.CH.push({r:'me',t:String(text)},{r:'ai',t:''});
      if (typeof window.render==='function') window.render(false);
      var ix=window.CH.length-1;
      return {set:function(value){window.CH[ix].t=String(value);if(typeof window.render==='function')window.render(false);},index:ix};
    }
    return {set:function(){}};
  }
  function ask(text) {
    text = String(text || '').trim();
    if (!text) return;
    if (/^(?:(?:hey\s+)?neo[, ]*\s*)?(?:open|show|bring up|go to)\s+(?:(?:the|my|main)\s+)?(?:neo\s+)?dashboard[.! ]*$/i.test(text)) {
      var dashboardReply = addChatPair(text);
      request('ui.dashboard',{}).then(function(result){
        dashboardReply.set(result && result.ok !== false ? 'Opening the NEO dashboard.' : ((result && result.error) || 'I could not open the dashboard.'));
        setState('IDLE');
      });
      return;
    }
    var bubble = addChatPair(text);
    activeChat = bubble;
    setState('THINKING');
    request('chat.send', {text:text}).then(function (result) {
      if (!result || result.ok !== true) {
        bubble.set((result && result.error) || 'NEO could not complete that request.');
        setState('IDLE');
      } else if (result.reply && (!activeChat || activeChat === bubble)) {
        bubble.set(result.reply);
        setState('IDLE');
      }
      if(activeChat===bubble) activeChat=null;
    });
  }
  function voiceToggle() {
    request(voiceOn ? 'voice.local.stop' : 'voice.local.start', {}).then(function (r) {
      if (!r || r.ok !== true) toast((r && r.error) || 'Local voice could not start.');
      else { voiceOn = true; setState('LISTENING'); toast('Local voice is listening.'); }
    });
  }
  window.neoAsk = ask;
  window.neoVoiceToggle = voiceToggle;
  window.neoRequest = request;
  function esc(value){return String(value==null?'':value).replace(/[&<>\"']/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','\"':'&quot;',"'":'&#39;'}[c]});}
  function setSettingsStatus(message,error){var e=document.getElementById('settings-status');if(e){e.textContent=String(message||'');e.className='settings-status'+(error?' error':'');}}
  function settingField(id,label,value,type,placeholder){return '<label class="settings-field">'+esc(label)+'<input class="settings-input" id="'+esc(id)+'" type="'+(type||'text')+'" autocomplete="off" value="'+esc(value)+'" placeholder="'+esc(placeholder||'')+'"></label>';}
  function settingButton(label,attribute,value){return '<button class="pl" '+attribute+'="'+esc(value)+'">'+esc(label)+'</button>';}
  function getField(id){var e=document.getElementById(id);return e?String(e.value||'').trim():'';}
  function dataOf(r){return r&&r.data&&typeof r.data==='object'?r.data:(r||{});}
  function loadSettings(){
    var panel=document.getElementById('settings-panel');if(!panel)return;
    setSettingsStatus('Loading saved settings…');
    Promise.all([request('settings.overview',{}),request('settings.getAIRoutingPreferences',{}),request('settings.getPrefs',{}),request('settings.getVynex',{}),request('settings.getDesktop',{}),request('ui.top.get',{}),request('ui.appearance.get',{}),request('updates.status',{}),request('personality.get',{}),request('telemetry',{})]).then(function(rows){
      if(!document.getElementById('settings-panel'))return;
      var overview=dataOf(rows[0]),routing=dataOf(rows[1]),prefs=dataOf(rows[2]),music=dataOf(rows[3]),desktop=dataOf(rows[4]),top=dataOf(rows[5]),appearance=dataOf(rows[6]),updates=dataOf(rows[7]),personality=dataOf(rows[8]),telemetry=(rows[9]&&rows[9].telemetry)||{};
      if(!rows[0].ok){setSettingsStatus(rows[0].error||'Could not load settings.',true);return;}
      var keys=(overview.secrets&&overview.secrets.keys)||[];
      var modelKeys=['gemini_model','nvidia_model','openai_model','anthropic_model','ollama_model'];
      var models=modelKeys.map(function(k){return settingField('route-'+k,k.replace('_model','').toUpperCase()+' model',routing[k]||'', 'text','Model name');}).join('');
      var providerTests={gemini_api_key:'gemini',nvidia_api_key:'nvidia',openai_api_key:'openai',anthropic_api_key:'anthropic'};
      var keyRows=keys.map(function(k){
        var actions=settingButton('Save','data-secret-save',k.field)+
          (k.set?settingButton('Clear','data-secret-clear',k.field):'')+
          (providerTests[k.field]?settingButton('Test','data-provider-test',providerTests[k.field]):'')+
          (k.url?settingButton('Get key','data-open-url',k.url):'');
        return '<div class="settings-key-row"><div><b>'+esc(k.label)+'</b><small>'+(k.set?'Saved · '+esc(k.source||'local'):'Not set')+(k.required?' · needed for live Gemini voice':'')+'</small></div><input class="settings-input" id="api-'+esc(k.field)+'" type="password" autocomplete="new-password" placeholder="Enter or replace key"><div class="settings-actions">'+actions+'</div></div>';
      }).join('');
      var plugins=(overview.plugins&&overview.plugins.plugins)||[];
      var pluginRows=plugins.map(pluginMarkup).join('');
      var auto=((overview.autonomy||{}).behaviours)||[];
      var autoRows=auto.map(function(item){return '<div class="row"><div>'+esc(item.label)+'<small>'+esc(item.detail)+'</small></div><button class="sw" data-autonomy-toggle="'+esc(item.key)+'" aria-checked="'+String(!!item.enabled)+'" aria-label="Toggle '+esc(item.label)+'"></button></div>';}).join('');
      var permissions=overview.permissions||{},profiles=permissions.profiles||{};
      var permissionRows=Object.keys(profiles).sort().map(function(name){var current=profiles[name];return '<label class="settings-field">'+esc(name)+'<select class="settings-select" data-permission="'+esc(name)+'">'+['auto','confirm','deny'].map(function(v){return '<option value="'+v+'"'+(v===current?' selected':'')+'>'+v+'</option>';}).join('')+'</select></label>';}).join('');
      var voices=prefs.voice_options||[];
      var voiceSelect='<label class="settings-field">Voice<select class="settings-select" id="pref-voice">'+voices.map(function(v){return '<option value="'+esc(v)+'"'+(v===prefs.voice_name?' selected':'')+'>'+esc(v)+'</option>';}).join('')+'</select></label>';
      var profileFields=settingField('pref-assistant','Assistant name',prefs.assistant_name||'NEO')+settingField('pref-user','Your name',prefs.user_name||'');
      var prefSwitches='<label class="row"><div>Wake word listening<small>Keep the local wake-word listener enabled</small></div><input id="pref-listening" type="checkbox" '+(prefs.always_listening?'checked':'')+'></label><label class="row"><div>Noise filter<small>Reduce steady background noise</small></div><input id="pref-noise" type="checkbox" '+((prefs.noise_gate||{}).enabled?'checked':'')+'></label>';
      var keyStatus=keys.filter(function(k){return k.set}).length+' of '+keys.length+' API keys saved';
      var health=overview.health||{};
      var presetOptions=['classic jarvis','professional','friendly','technical','minimal'];
      var personalityFields='<label class="settings-field">Personality preset<select id="personality-preset" class="settings-select">'+presetOptions.map(function(v){return '<option value="'+v+'"'+(v===(personality.preset||'classic jarvis')?' selected':'')+'>'+v+'</option>';}).join('')+'</select></label>'+['formality','humor','proactivity','length','speech_rate'].map(function(k){var value=personality[k]==null?(k==='speech_rate'?100:40):personality[k];return '<label class="settings-field">'+k.replace('_',' ')+' · <span id="personality-'+k+'-value">'+esc(value)+'</span><input class="settings-input" type="range" id="personality-'+k+'" min="'+(k==='speech_rate'?70:0)+'" max="'+(k==='speech_rate'?130:100)+'" value="'+esc(value)+'"></label>';}).join('');
      var html='<div class="settings-card"><h3>AI routing and models</h3><p>Automatic uses cloud when online and the saved Ollama model when offline.</p><div class="settings-fields"><label class="settings-field">Routing mode<select id="route-mode" class="settings-select">'+['automatic','ollama','gemini','nvidia'].map(function(m){return '<option value="'+m+'"'+(m===(routing.mode||'automatic')?' selected':'')+'>'+m+'</option>';}).join('')+'</select></label>'+models+'</div><div class="settings-actions">'+settingButton('Save model settings','data-routing-save','1')+'</div><div id="provider-status" class="settings-status"></div></div>'+
      '<div class="settings-card"><h3>Offline Ollama</h3><p>Only installed models are selected; saving here does not download anything.</p><div class="settings-fields">'+settingField('ollama-url','Local server URL','http://127.0.0.1:11434')+settingField('ollama-model','Installed model',routing.ollama_model||'','text','Example: qwen3:4b')+'</div><div class="settings-actions">'+settingButton('Save Ollama','data-ollama-save','1')+settingButton('Test local model','data-ollama-test','1')+'</div></div>'+
      '<div class="settings-card"><h3>Cloud API keys</h3><p>'+esc(keyStatus)+'. Values are never sent back to this page.</p><details><summary>Show key setup fields</summary>'+keyRows+'</details></div>'+
      '<div class="settings-card"><h3>Voice and microphone</h3><p>Current voice and wake-word preferences.</p><div class="settings-fields">'+profileFields+voiceSelect+settingField('pref-input','Microphone device',prefs.input_device||'','text','Default device')+settingField('pref-output','Speaker device',prefs.output_device||'','text','Default device')+'</div>'+prefSwitches+'<div class="settings-actions">'+settingButton('Save voice settings','data-prefs-save','1')+settingButton('Test microphone','data-mic-test','1')+'</div></div>'+
      '<div class="settings-card"><h3>Installed plugins</h3><p>'+esc(String((overview.plugins||{}).enabled||0))+' enabled of '+esc(String((overview.plugins||{}).total||0))+' · '+esc(String((overview.plugins||{}).missing||[]).length)+' missing files</p><input id="settings-plugin-search" class="settings-input" placeholder="Search plugins"><div id="settings-plugins" class="settings-stack">'+(pluginRows||'<p>No plugin files were found.</p>')+'</div></div>'+
      '<div class="settings-card"><h3>Personality</h3><p>These saved settings affect new answers and speech.</p><div class="settings-fields">'+personalityFields+'</div><div class="settings-actions">'+settingButton('Save personality','data-personality-save','1')+'</div></div>'+
      '<div class="settings-card"><h3>Appearance and app behavior</h3><div class="settings-fields"><label class="settings-field">Default permission for unlisted tools<select id="permission-default" class="settings-select">'+['auto','confirm','deny'].map(function(v){return '<option value="'+v+'"'+(v===(permissions.default||'confirm')?' selected':'')+'>'+v+'</option>';}).join('')+'</select></label><label class="settings-field">Close button<select id="desktop-close" class="settings-select">'+['companion','tray'].map(function(v){return '<option value="'+v+'"'+(v===(desktop.close_behavior||'companion')?' selected':'')+'>'+v+'</option>';}).join('')+'</select></label>'+settingField('appearance-tint','Glass tint',appearance.tint==null?35:appearance.tint,'number','0–100')+'</div><label class="row"><div>Reduce motion</div><input id="desktop-motion" type="checkbox" '+(desktop.reduced_motion?'checked':'')+'></label><label class="row"><div>Pause animations</div><input id="desktop-pause" type="checkbox" '+(desktop.animations_paused?'checked':'')+'></label><label class="row"><div>Always on top</div><input id="desktop-top" type="checkbox" '+(top.enabled?'checked':'')+'></label><label class="row"><div>Glass effect</div><input id="appearance-glass" type="checkbox" '+(appearance.glass?'checked':'')+'></label><label class="row"><div>Notifications</div><input id="appearance-notifications" type="checkbox" '+(appearance.notifications?'checked':'')+'></label><div class="settings-actions">'+settingButton('Save app behavior','data-desktop-save','1')+settingButton('Save appearance','data-appearance-save','1')+settingButton('Switch theme','data-t','theme')+'</div><details><summary>Tool permissions</summary><div class="settings-fields">'+permissionRows+'</div></details><details><summary>Background features</summary>'+autoRows+'</details></div>'+
      '<div class="settings-card"><h3>Response performance</h3><p>Shows measurements from actual replies. It does not guess a speed.</p><div class="settings-fields"><div>First visible text<small id="perf-first">—</small></div><div>Provider time<small id="perf-provider">—</small></div><div>Total response<small id="perf-total">—</small></div><div>Last provider<small id="perf-name">—</small></div><div>CPU<small>'+esc(telemetry.cpu==null?'Unavailable':Math.round(telemetry.cpu)+'%')+'</small></div><div>Memory<small>'+esc(telemetry.ram_pct==null?'Unavailable':Math.round(telemetry.ram_pct)+'%')+'</small></div></div></div>'+
      '<div class="settings-card"><h3>Updates</h3><p>Installed '+esc(updates.installed_version||'unknown')+' · '+esc(updates.channel||'stable')+' channel · verified HTTPS releases.</p><label class="row"><div>Automatic update check</div><input id="update-auto" type="checkbox" '+(updates.auto_check?'checked':'')+'></label><label class="settings-field">Release channel<select id="update-channel" class="settings-select"><option value="stable"'+(updates.channel==='stable'?' selected':'')+'>Stable</option><option value="beta"'+(updates.channel==='beta'?' selected':'')+'>Beta</option><option value="development"'+(updates.channel==='development'?' selected':'')+'>Development</option></select></label><div id="update-status" class="settings-status">'+esc((updates.latest&&updates.latest.message)||'No recent update check.')+'</div><div class="settings-actions">'+settingButton('Save update settings','data-update-save','1')+settingButton('Check now','data-update-check','1')+'</div></div>'+
      '<div class="settings-card"><h3>Music player connection</h3><p>Choose the local player. Pairing tokens stay in local secrets.</p><div class="settings-fields"><label class="settings-field">Player<select id="music-player" class="settings-select"><option value="vynex"'+(music.music_player==='vynex'?' selected':'')+'>VYNEX</option><option value="spotify"'+(music.music_player==='spotify'?' selected':'')+'>Spotify</option></select></label>'+settingField('music-url','Local API URL',music.base_url||'http://127.0.0.1:47831/v1')+settingField('music-path','Player app path',music.executable||'')+settingField('music-token','Pairing token','', 'password','Leave blank to keep saved token')+'</div><div class="settings-actions">'+settingButton('Save music connection','data-vynex-save','1')+'<small>'+(music.token_set?'Token saved':'No token saved')+'</small></div></div>'+
      '<div class="settings-card"><h3>Feature status</h3><p>'+esc(String(health.capabilities_working||0))+' of '+esc(String(health.capabilities_total||0))+' features marked working. Errors are shown in Activity and self-check.</p><div id="feature-problems" class="settings-note">'+esc((health.ledger_problems||[]).join(' · ')||'No capability ledger problems')+'</div></div>';
      panel.innerHTML=html;
      setSettingsStatus('Settings loaded. '+keyStatus+'.');
    }).catch(function(error){setSettingsStatus('Settings failed to load: '+error,true);});
  }
  function pluginMarkup(p){var state=p.file_exists?(p.enabled?'Enabled':'Disabled'):'Plugin file missing';return '<div class="plugin-row" data-plugin-row="'+esc(p.name)+'"><div><b>'+esc(p.name)+'</b><small>'+esc(state)+' · '+esc(p.status||'Unlisted')+'</small></div><button class="sw" data-plugin-toggle="'+esc(p.name)+'" aria-checked="'+String(!!p.enabled)+'" aria-label="Toggle '+esc(p.name)+'" '+(!p.file_exists?'disabled':'')+'></button></div>';}
  function loadPlugins(){var panel=document.getElementById('plugins-panel');if(!panel)return;var status=document.getElementById('plugins-status');if(status)status.textContent='Loading installed plugins…';request('settings.listPlugins',{}).then(function(r){if(!document.getElementById('plugins-panel'))return;if(!r.ok){if(status)status.textContent=r.error||'Plugin list unavailable.';return;}var rows=r.plugins||[];panel.innerHTML=rows.map(pluginMarkup).join('')||'<div class="na">No plugins found.</div>';if(status)status.textContent=(r.enabled||0)+' enabled · '+rows.length+' installed';});}
  function saveSetting(cmd,payload,statusId,after){var status=document.getElementById(statusId||'settings-status');if(status){status.textContent='Saving…';status.className='settings-status';}request('settings.'+cmd,payload).then(function(r){if(status){status.textContent=r.ok?'Saved successfully.':(r.error||'Could not save settings.');status.className='settings-status'+(r.ok?'':' error');}if(r.ok&&after)after(r);});}
  window.neoRefreshTelemetry = function () {
    request('telemetry', {}).then(function (r) {
      var t=r && r.telemetry;
      if (!t) return;
      var values={cpu:Number(t.cpu)||0,ram:Number(t.ram_pct)||0,gpu:null};
      if (window.D) {
        Object.keys(window.D).forEach(function(k){var v=values[k];if(v===null)return;window.D[k]=Array(window.D[k].length || 24).fill(v);});
      }
      Object.keys(values).forEach(function(k){
        var v=values[k];
        document.querySelectorAll('[data-val="'+k+'"],[data-v="'+k+'"]').forEach(function(e){e.textContent=v===null?'Unavailable':Math.round(v)+'%';});
        document.querySelectorAll('[data-sp="'+k+'"]').forEach(function(e){if(v!==null && window.spark && window.D)e.innerHTML=window.spark(window.D[k]);});
      });
      document.querySelectorAll('[data-val="gpu"],[data-v="gpu"]').forEach(function(e){e.textContent='Unavailable';});
    });
  };

  function actionFor(button) {
    var d=button.dataset || {};
    if(d.secretSave){var keyValue=getField('api-'+d.secretSave);if(!keyValue){toast('Enter an API key first.');return true;}request('settings.setSecret',{field:d.secretSave,value:keyValue}).then(function(r){toast(r.ok?'API key saved locally':(r.error||'Key could not be saved'));if(r.ok)loadSettings();});return true;}
    if(d.secretClear){if(!window.confirm('Clear this saved API key from this computer?'))return true;request('settings.clearSecret',{field:d.secretClear}).then(function(r){toast(r.ok?'Saved key cleared':(r.error||'Key could not be cleared'));if(r.ok)loadSettings();});return true;}
    if(d.providerTest){var testMap={gemini:'Gemini',nvidia:'Nvidia',openai:'OpenAI',anthropic:'Anthropic'};var testModel={gemini:'gemini_model',nvidia:'nvidia_model',openai:'openai_model',anthropic:'anthropic_model'};var providerStatus=document.getElementById('provider-status');if(providerStatus)providerStatus.textContent='Testing '+testMap[d.providerTest]+'…';request('settings.test'+testMap[d.providerTest],{model:getField('route-'+testModel[d.providerTest])}).then(function(r){var msg=r.ok?(testMap[d.providerTest]+' connected · '+(r.model||'model tested')+(r.latency_s?' · '+Number(r.latency_s).toFixed(2)+'s':'')):(r.error||'Provider test failed');if(providerStatus){providerStatus.textContent=msg;providerStatus.className='settings-status'+(r.ok?'':' error');}else toast(msg);});return true;}
    if(d.routingSave){saveSetting('setAIRouting',{mode:getField('route-mode'),gemini_model:getField('route-gemini_model'),nvidia_model:getField('route-nvidia_model'),openai_model:getField('route-openai_model'),anthropic_model:getField('route-anthropic_model'),ollama_model:getField('route-ollama_model')});return true;}
    if(d.ollamaSave){saveSetting('setOllama',{base_url:getField('ollama-url'),model:getField('ollama-model')},'settings-status',function(){loadSettings();});return true;}
    if(d.ollamaTest){var providerStatus=document.getElementById('provider-status');if(providerStatus)providerStatus.textContent='Testing the installed local Ollama model…';request('settings.testOllama',{base_url:getField('ollama-url'),model:getField('ollama-model')}).then(function(r){var msg=r.ok?'Ollama replied in '+Number(r.latency_s||0).toFixed(2)+'s · '+(r.model||''):(r.error||'Ollama test failed');if(providerStatus){providerStatus.textContent=msg;providerStatus.className='settings-status'+(r.ok?'':' error');}else toast(msg);});return true;}
    if(d.prefsSave){var prefPayload={assistant_name:getField('pref-assistant'),user_name:getField('pref-user'),voice_name:getField('pref-voice'),input_device:getField('pref-input'),output_device:getField('pref-output'),always_listening:!!(document.getElementById('pref-listening')||{}).checked,noise_gate:{enabled:!!(document.getElementById('pref-noise')||{}).checked}};saveSetting('savePrefs',prefPayload,'settings-status',function(r){var changed=r.changed||[];if(changed.indexOf('voice')>=0)request('ui.voice',{voice:prefPayload.voice_name});if(changed.indexOf('input_device')>=0||changed.indexOf('output_device')>=0)request('ui.audioDevices',{input_device:prefPayload.input_device,output_device:prefPayload.output_device});});return true;}
    if(d.pluginToggle){var pluginEnabled=button.getAttribute('aria-checked')!=='true';button.disabled=true;request('settings.setPlugin',{name:d.pluginToggle,enabled:pluginEnabled}).then(function(r){toast(r.ok?(pluginEnabled?'Plugin enabled':'Plugin disabled'):(r.error||'Plugin setting failed'));loadPlugins();var sp=document.getElementById('settings-panel');if(sp)loadSettings();});return true;}
    if(d.autonomyToggle){var autonomyEnabled=button.getAttribute('aria-checked')!=='true';request('settings.setAutonomy',{key:d.autonomyToggle,enabled:autonomyEnabled}).then(function(r){toast(r.ok?(r.message||'Setting saved'):(r.error||'Could not update setting'));if(r.ok)loadSettings();});return true;}
    if(d.desktopSave){var desktopPayload={reduced_motion:!!(document.getElementById('desktop-motion')||{}).checked,animations_paused:!!(document.getElementById('desktop-pause')||{}).checked,close_behavior:getField('desktop-close')};saveSetting('setDesktop',desktopPayload,'settings-status',function(){var top=!!(document.getElementById('desktop-top')||{}).checked;request('ui.top',{enabled:top});});return true;}
    if(d.vynexSave){var token=getField('music-token');request('settings.saveVynex',{base_url:getField('music-url'),token:token,executable:getField('music-path'),music_player:getField('music-player')}).then(function(r){toast(r.ok?'Music player settings saved locally':(r.error||'Music settings could not be saved'));if(r.ok)loadSettings();});return true;}
    if(d.micTest){voiceToggle();return true;}
    if(d.pluginRefresh){loadPlugins();return true;}
    if (d.ask) { ask(d.ask); return true; }
    if (d.s) { toast('NEO state follows real voice and task activity.'); return true; }
    if (d.app) { ask('Open '+d.app); return true; }
    if (d.t==='mic' || d.t==='Mic test') { voiceToggle(); return true; }
    if (d.t==='Reset') { request('ui.reset',{}).then(function(r){toast(r.ok?'Position reset':r.error);}); return true; }
    if (d.t==='Search') {
      var q=window.prompt('Search for a file name');
      if(q) request('files.search',{query:q}).then(function(r){toast(r.ok?(r.hits||[]).length+' matches found':r.error);});
      return true;
    }
    if (d.t==='Preview' || d.t==='Recent') { ask('Show recent files'); return true; }
    if (d.t==='pin') {
      var enabled=button.getAttribute('aria-checked')!=='true';
      request('ui.top',{enabled:enabled}).then(function(r){if(!r.ok)toast(r.error);});
      return true;
    }
    if (button.classList.contains('sw')) {
      var on=button.getAttribute('aria-checked')!=='true';
      if(d.t==='cam') {
        button.setAttribute('aria-checked',String(on));
        request('ui.gesture',{enabled:on}).then(function(r){updateGestureStatus(r);if(!r.ok)toast(r.error||'Gesture tracking could not start.');else toast(r.message||'Gesture setting updated.');});
        return true;
      }
      if(d.t==='pin') return true;
      return false;
    }
    if (d.del!==undefined) { toast('This saved item is not available in NEO memory.'); return true; }
    if (d.t==='theme') { request('theme.get',{}).then(function(r){ if(r.ok) request('theme.set',{accent:r.accent==='#438bfa'?'#26e0d6':'#438bfa'}).then(function(x){toast(x.ok?'Theme saved':x.error);}); else toast(r.error); }); return true; }
    if (d.t) { toast('Use the command bar for “'+d.t+'”.'); return true; }
    return false;
  }

  document.addEventListener('submit',function(e){
    if(e.target && (e.target.id==='f')) {e.preventDefault();e.stopImmediatePropagation();var text=input.value;input.value='';ask(text);}
  },true);
  document.addEventListener('keydown',function(e){
    if(e.target===input && e.key==='Enter') {e.preventDefault();e.stopImmediatePropagation();var text=input.value;input.value='';ask(text);}
  },true);
  document.addEventListener('click',function(e){
    var button=e.target && e.target.closest ? e.target.closest('button') : null;
    if(!button)return;
    if(button.id==='mic') {e.preventDefault();e.stopImmediatePropagation();voiceToggle();return;}
    if(button.id==='ex' || button.id==='av') {var expand=!(document.getElementById('neo')||{}).classList.contains('open');request('ui.expand',{expanded:expand});return;}
    if(isDashboard && (button.id==='orb' || button.closest('#orb'))) {request('ui.companion',{});return;}
    if(button.id==='send' || button.id==='snd') {e.preventDefault();e.stopImmediatePropagation();if(button.dataset.busy==='true'){request('chat.stop',{});setState('IDLE');}else{var text=input && input.value; if(input)input.value='';ask(text);}return;}
    if(button.id==='tray' || button.id==='hide') {e.preventDefault();e.stopImmediatePropagation();request('ui.tray',{});return;}
    if(button.id==='quit') {e.preventDefault();e.stopImmediatePropagation();request('ui.exit',{});return;}
    if(button.id==='pin') {e.preventDefault();e.stopImmediatePropagation();var on=button.textContent.indexOf('off')>=0;request('ui.top',{enabled:on}).then(function(){button.textContent='Always on top: '+(on?'on':'off');});return;}
    if(button.id==='dashboard') {e.preventDefault();e.stopImmediatePropagation();request('ui.dashboard',{});return;}
    if(button.id==='companion') {e.preventDefault();e.stopImmediatePropagation();request('ui.companion',{});return;}
    if(button.id==='mk' || button.closest('#mk')) {e.preventDefault();e.stopImmediatePropagation();request('ui.companion',{});return;}
    if(actionFor(button)) {e.preventDefault();e.stopImmediatePropagation();}
  },true);
  document.addEventListener('neo:response',function(e){
    var env=e.detail||{},done=pending[env.req];
    if(done){delete pending[env.req];done(env.data||{});}
  });
  document.addEventListener('neo:event',function(e){
    var ev=e.detail||{},data=ev.data||{};
    if(ev.type==='chat.delta' && activeChat) activeChat.set(data.text || '');
    if(ev.type==='jarvis.state' || ev.type==='state') setState(data.state);
    if(ev.type==='voice.local.state') {voiceOn=String(data.state||'').toUpperCase()==='LISTENING';setState(voiceOn?'LISTENING':'IDLE');}
    if(ev.type==='voice.local.error') {voiceOn=false;setState('IDLE');toast(data.error||'Voice error');}
    if(ev.type==='voice.local.transcript' && data.text) toast('Heard: '+data.text);
    if(ev.type==='gesture.status' && isDashboard) updateGestureStatus(data);
    if(ev.type==='ui.dashboard.open' && isDashboard) request('ui.dashboard',{});
    if(ev.type==='gesture.action' && isDashboard){
      if(data.gesture==='thumbs_up') voiceToggle();
      if((data.gesture==='swipe_left'||data.gesture==='swipe_right')&&typeof window.go==='function'){
        var nav=Array.prototype.slice.call(document.querySelectorAll('.nb[data-v]')).map(function(b){return b.dataset.v;});
        var at=nav.indexOf(window.cur),step=data.gesture==='swipe_right'?1:-1;
        if(nav.length)window.go(nav[(Math.max(0,at)+step+nav.length)%nav.length]);
      }
    }
    if(ev.type==='panel' && isDashboard && typeof window.go==='function' && data.view) window.go(data.view);
    if(ev.type==='desktop.preferences') document.documentElement.classList.toggle('reduced-motion',!!(data.reduced_motion||data.animations_paused));
  });
  function updateGestureStatus(data){
    data=data||{};var state=String(data.state||'off').toLowerCase(),message=String(data.message||'');
    var active=state==='active',starting=state==='starting'||state==='stopping';
    var label=document.getElementById('gesture-status'),view=document.getElementById('vf'),text=document.getElementById('vt');
    var toggle=document.querySelector('.sw[data-t="cam"]');
    if(toggle)toggle.setAttribute('aria-checked',String(active||state==='starting'));
    if(view)view.className='vf'+(active?' on':'');
    if(text)text.textContent=active?'Camera on · hand tracking active':(state==='error'?(message||'Gesture tracking failed.'):(state==='stopping'?'Turning camera off…':state==='starting'?'Starting camera…':'Camera is off.'));
    if(label)label.textContent=active?'Active · point, pinch, swipe, open palm, fist and thumbs up':(message|| (starting?'Starting…':'Off · camera not in use'));
  }
  document.addEventListener('change',function(e){
    var target=e.target;if(!target)return;
    if(target.id==='settings-plugin-search'){var query=String(target.value||'').toLowerCase();document.querySelectorAll('[data-plugin-row]').forEach(function(row){row.hidden=row.dataset.pluginRow.toLowerCase().indexOf(query)<0;});return;}
    if(target.id==='permission-default'){saveSetting('setDefaultPermission',{profile:target.value});return;}
    if(target.dataset && target.dataset.permission){request('settings.setPermission',{tool:target.dataset.permission,profile:target.value}).then(function(r){if(!r.ok){toast(r.error||'Permission update failed.');loadSettings();}else toast('Permission saved for '+target.dataset.permission);});}
  });
  if (window.QWebChannel && window.qt && qt.webChannelTransport) {
    new QWebChannel(qt.webChannelTransport,function(channel){
      window.neoBridge=channel.objects.neo;
      window.neoBridge.response.connect(function(raw){try{var e=JSON.parse(raw);document.dispatchEvent(new CustomEvent('neo:response',{detail:e}));}catch(_){}});
      window.neoBridge.event.connect(function(raw){try{var e=JSON.parse(raw);document.dispatchEvent(new CustomEvent('neo:event',{detail:e}));}catch(_){}});
      request('status',{}).then(function(r){if(r.ok===false)setState('OFFLINE');});
      if(isDashboard) request('flights.status',{}).then(function(r){if(window.updateFlightStatus)window.updateFlightStatus(r);});
      window.neoRefreshTelemetry();
    });
  }
  if(isDashboard && typeof window.go==='function'){
    var renderPage=window.go;
    window.go=function(view){var result=renderPage(view);if(view==='set')loadSettings();if(view==='plug')loadPlugins();return result;};
  }
  setInterval(function(){
    if(document.hidden)return;
    if(isDashboard && window.cur==='flight' && window.refreshFlightStatus) window.refreshFlightStatus();
    if(isDashboard ? (window.cur==='home'||window.cur==='sys') : window.cur==='sys') window.neoRefreshTelemetry();
  },5000);
}());
