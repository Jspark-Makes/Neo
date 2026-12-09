(function () {
  'use strict';
  var state = {running:false, aircraft:[], count:0, error:null, configured:false};
  var esc = function (v) { return String(v == null ? '' : v).replace(/[&<>"']/g, function (c) { return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]; }); };

  function render() {
    var root = document.getElementById('flight-map');
    if (!root) return;
    var canvas = document.getElementById('flight-canvas');
    var ctx = canvas && canvas.getContext('2d');
    if (!ctx) return;
    var rect = canvas.getBoundingClientRect(), scale = window.devicePixelRatio || 1;
    if (rect.width < 1 || rect.height < 1) return;
    canvas.width = Math.round(rect.width * scale); canvas.height = Math.round(rect.height * scale);
    ctx.setTransform(scale, 0, 0, scale, 0, 0);
    var w = rect.width, h = rect.height;
    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = '#081326'; ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = 'rgba(102,156,214,.15)'; ctx.lineWidth = 1;
    for (var lat=-60; lat<=60; lat+=30) { var y=(90-lat)*h/180; ctx.beginPath();ctx.moveTo(0,y);ctx.lineTo(w,y);ctx.stroke(); }
    for (var lon=-150; lon<=180; lon+=30) { var x=(lon+180)*w/360;ctx.beginPath();ctx.moveTo(x,0);ctx.lineTo(x,h);ctx.stroke(); }
    // Simplified coastline silhouettes are decorative; plotted aircraft always come from OpenSky.
    var land = [[[-168,70],[-135,70],[-120,55],[-125,40],[-110,25],[-98,18],[-82,8],[-78,25],[-65,48],[-85,60],[-105,72]],
      [[-80,12],[-68,8],[-52,-2],[-44,-18],[-55,-40],[-70,-55],[-77,-30]],
      [[-12,72],[35,70],[60,55],[45,42],[38,25],[15,5],[-5,5],[-16,30],[-10,52]],
      [[35,68],[90,72],[145,60],[170,48],[150,35],[125,22],[105,5],[78,8],[60,25],[42,38]],
      [[112,-11],[155,-10],[153,-38],[130,-44],[114,-30]],
      [[-24,64],[-14,65],[-12,58],[-22,58]]];
    ctx.fillStyle='rgba(45,76,112,.48)';ctx.strokeStyle='rgba(85,125,174,.3)';
    land.forEach(function(poly){ctx.beginPath();poly.forEach(function(p,i){var x=(p[0]+180)*w/360,y=(90-p[1])*h/180;i?ctx.lineTo(x,y):ctx.moveTo(x,y)});ctx.closePath();ctx.fill();ctx.stroke();});
    (state.aircraft || []).forEach(function(a){var lat=Number(a.lat),lon=Number(a.lon);if(!Number.isFinite(lat)||!Number.isFinite(lon)||Math.abs(lat)>90||Math.abs(lon)>180)return;
      var x=(lon+180)*w/360,y=(90-lat)*h/180;
      ctx.beginPath();ctx.arc(x,y,3.3,0,Math.PI*2);ctx.fillStyle=a.on_ground?'#ffb15c':'#65e5ff';ctx.shadowColor=ctx.fillStyle;ctx.shadowBlur=9;ctx.fill();ctx.shadowBlur=0;
    });
    var count = document.getElementById('flight-count'), conn = document.getElementById('flight-connection'), err = document.getElementById('flight-error'), stamp=document.getElementById('flight-updated');
    if(count) count.textContent=(state.count||0).toLocaleString()+' aircraft';
    if(conn) conn.textContent=state.running?'Live feed active':(state.configured?'Feed stopped':'OpenSky credentials not configured');
    if(err){err.textContent=state.error || (!state.configured?'Add OPENSKY_CLIENT_ID and OPENSKY_CLIENT_SECRET to .env, then restart NEO.':'');err.hidden=!err.textContent;}
    if(stamp) stamp.textContent=state.ts?('Updated '+new Date(state.ts*1000).toLocaleTimeString()):'Waiting for first OpenSky update';
    var toggle=document.getElementById('flight-toggle');
    if(toggle){toggle.textContent=state.running?'Stop live map':'Start live map';toggle.dataset.enabled=state.running?'true':'false';}
    var list=document.getElementById('flight-list');
    if(list){var entries=(state.aircraft||[]).slice(0,12);list.innerHTML=entries.length?entries.map(function(a){return '<div class="row"><div><strong>'+esc(a.callsign||a.id||'Unknown aircraft')+'</strong><small>'+esc(a.country||'Country unavailable')+' · '+(a.on_ground?'On ground':esc(a.phase||'Airborne'))+'</small></div><span>'+esc(a.speed_kn==null?'—':a.speed_kn+' kt')+'</span></div>';}).join(''):'<div class="na">No aircraft positions received yet. Start the live feed; feed errors will appear above.</div>';}
  }
  window.updateFlightStatus=function(data){state=Object.assign(state,data||{});state.aircraft=Array.isArray(state.aircraft)?state.aircraft:[];render();};
  window.refreshFlightStatus=function(){if(window.neoRequest)window.neoRequest('flights.status',{}).then(window.updateFlightStatus);};
  window.V.flight=function(){var html=window.sec('Live flight map','Aircraft positions from OpenSky state vectors. Callsigns are aircraft identifiers; routes and schedules are not available.',
    '<div id="flight-map" style="max-width:1100px"><div style="display:flex;gap:12px;align-items:center;flex-wrap:wrap;margin-bottom:12px"><button class="pl" id="flight-toggle" data-flight-toggle>Start live map</button><b id="flight-count" style="color:var(--cy)">0 aircraft</b><span id="flight-connection" style="color:var(--mu)">Checking feed…</span><span id="flight-updated" style="color:var(--mu);margin-left:auto">Waiting for update</span></div><div id="flight-error" class="na" role="status" hidden></div><div style="position:relative;height:min(48vh,430px);min-height:250px;border:1px solid var(--edge);border-radius:18px;overflow:hidden"><canvas id="flight-canvas" style="width:100%;height:100%;display:block" aria-label="Map showing live aircraft positions"></canvas><small style="position:absolute;right:12px;bottom:8px;color:#9eacc5;background:#081326bb;padding:3px 7px;border-radius:8px">Schematic map · real OpenSky positions</small></div><p class="l" style="font-size:12px">Positions refresh from the existing OpenSky feed. Orange markers are on the ground; cyan markers are airborne.</p><div id="flight-list" style="max-width:740px"></div></div>');
    setTimeout(function(){render();window.refreshFlightStatus();},0);return html;};
  document.addEventListener('click',function(e){var b=e.target.closest('[data-flight-toggle]');if(!b)return;e.preventDefault();var enable=b.dataset.enabled!=='true';if(!window.neoRequest)return; b.disabled=true;window.neoRequest('flights.toggle',{enabled:enable}).then(function(r){b.disabled=false;window.updateFlightStatus(r);if(r.ok===false&&window.toast)window.toast(r.error||'Flight feed could not start.');});});
  document.addEventListener('neo:event',function(e){var ev=e.detail||{};if(ev.type==='flights'){window.updateFlightStatus(ev.data||{});}});
  window.addEventListener('resize',function(){if(window.cur==='flight')render();});
}());
