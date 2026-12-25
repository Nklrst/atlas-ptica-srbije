// Mrežne podloge i slojevi za besplatan nekomercijalni portal. Bez izvoza u album.
// bird: slojevi izabrane ptice iz globus.js { state(), heading(), toggle(id, on), alpha(id), layers(id), border(), zoom(id), reset() }.
function createMapLayers(viewer, sites, onLocate, onToggle, bird) {
  const get = id => document.getElementById(id)
  const stack = viewer.imageryLayers
  const key = 'ptice-podloga-v3'
  const eox = (name,ext) => 'https://tiles.maps.eox.at/wmts/1.0.0/'+name+'_3857/default/g/{z}/{y}/{x}.'+ext
  const wdpa = 'https://data-gis.unep-wcmc.org/server/rest/services/ProtectedSites/The_World_Database_of_Protected_Areas/MapServer'
  const area = Cesium.Rectangle.fromDegrees(18.4,41.5,23.5,46.6)
  const link = (url,label) => '<a href="'+url+'" target="_blank" rel="noopener">'+label+' ↗</a>'
  const cartography = link('https://maps.eox.at/','Rendering © EOX')+' · MapServer · © '+link('https://www.openstreetmap.org/copyright','OpenStreetMap')+' '+link('https://maps.eox.at/#data','i drugi')
  const sources = {
    karta: [eox('terrain-light','jpg'),17,cartography],
    satelit: [eox('s2cloudless-2025','jpg'),13,
      link('https://cloudless.eox.at','EOxCloudless')+' by '+link('https://eox.at','EOX IT Services GmbH')+' (Contains modified Copernicus Sentinel data 2025) · '+link('https://cloudless.eox.at/license-non-commercial','CC BY-NC-SA')],
    noc: ['https://gibs.earthdata.nasa.gov/wmts/epsg3857/best/VIIRS_Black_Marble/default/2016-01-01/GoogleMapsCompatible_Level8/{z}/{y}/{x}.png',8,
      link('https://earthobservatory.nasa.gov/features/NightLights','NASA Black Marble 2016')],
    nazivi: [eox('overlay_bright','png'),16,cartography],
    vode: ['https://storage.googleapis.com/global-surface-water/tiles2021/occurrence/{z}/{x}/{y}.png',13,
      link('https://global-surface-water.appspot.com/','Source: EC JRC/Google')],
    // Nivo 4: šestougao je kod nas širok oko 37 km. Svaki sledeći nivo ga prepolovi, a nivo 14 bi otkrio mesto na oko 36 m.
    svet: ['https://api.gbif.org/v2/map/occurrence/density/{z}/{x}/{y}@2x.png?srs=EPSG:3857&taxonKey=SPECIES&bin=hex&hexPerTile=48&style=classic-noborder.poly',4,link('https://www.gbif.org','GBIF')],
    zastita: [wdpa+'/export?bbox={westProjected},{southProjected},{eastProjected},{northProjected}&bboxSR=3857&imageSR=3857&size=512,512&layers=show:0,1&transparent=true&format=png32&f=image',15,
      link('https://www.protectedplanet.net/','UNEP-WCMC i IUCN · Protected Planet')],
  }
  // Površine od gornje ka donjoj: prvo one za celu Srbiju, pa slojevi ptice. Tačke i linije su uvek iznad njih, a nazivi iznad svega.
  const ORDER = ['zastita','vode','svet','gn','obs']
  const COUNTRY = ['zastita','vode']
  const ALPHA = {prac:100,seobe:100,odm:100,iba:100,zastita:65,svet:85,vode:70,gn:80,obs:80}
  let state = {base:'karta',mute:30,nazivi:true,vode:false,svet:false,zastita:false,iba:false,order:[...ORDER],alpha:{...ALPHA}}
  const toggles = ['nazivi','vode','svet','zastita','iba']
  try {
    const saved = JSON.parse(localStorage.getItem(key))
    if (['karta','satelit','noc'].includes(saved?.base)) state.base = saved.base
    for (const t of toggles) if (typeof saved?.[t] === 'boolean') state[t]=saved[t]
    const percent = (v,min) => Math.min(100,Math.max(min,v))
    if (Number.isFinite(saved?.mute)) state.mute=percent(saved.mute,0)
    // Raniji zajednički klizač važio je za podatke o ptici.
    if (Number.isFinite(saved?.opacity)) state.alpha.obs=state.alpha.gn=percent(saved.opacity,5)
    for (const t in ALPHA) if (Number.isFinite(saved?.alpha?.[t])) state.alpha[t]=percent(saved.alpha[t],5)
    if (Array.isArray(saved?.order) && [...saved.order].sort().join()===[...ORDER].sort().join())
      state.order=[...saved.order.filter(t=>COUNTRY.includes(t)),...saved.order.filter(t=>!COUNTRY.includes(t))]
  } catch {}
  const active = {}
  const errors = new Set()
  const sitePins = []
  let species = null, all = false, secret = false
  function message() {
    get('layers-state').textContent = errors.size ? 'Neke pločice nisu učitane. Proveri vezu ili promeni podlogu.' : ''
    get('layers').classList.toggle('network-error',errors.size>0)
  }
  function install(slot, name, alpha=1, taxon='') {
    const tag = name + ':' + taxon
    if (active[slot]?.tag === tag) return
    if (active[slot]) stack.remove(active[slot].layer,true)
    delete active[slot]
    errors.delete(slot)
    message()
    if (!name) return
    const [url,level,credit] = sources[name]
    const width = ['svet','zastita'].includes(name) ? 512 : 256
    const provider = new Cesium.UrlTemplateImageryProvider({
      url:url.replace('SPECIES',taxon), maximumLevel:level, tileWidth:width, tileHeight:width,
      ...(name==='zastita'?{rectangle:area,minimumLevel:5}:{}),
      credit:new Cesium.Credit(name==='svet'
        // Osetljive vrste (GEO.tiho) ne vode na pretragu sa tačnim tačkama. checklistKey je GBIF-ova stara sistematika, kojoj pripadaju naši ključevi.
        ? GEO.tiho?.some(k=>String(SPISAK.keys?.[k])===String(taxon)) ? link('https://www.gbif.org','GBIF · vezu ka prijavama skrivamo radi zaštite ptica')
          : link('https://www.gbif.org/occurrence/search?checklistKey=d7dddbf4-2cf0-4f39-9b2a-bb099caae36c&taxon_key='+encodeURIComponent(taxon),'GBIF · svetske prijave i izvori')
        : credit,true),
    })
    const layer = new Cesium.ImageryLayer(provider,{alpha,
      ...(name==='vode'?{colorToAlpha:new Cesium.Color(0,0,1,1),colorToAlphaThreshold:.12}:{}),
    })
    active[slot]={tag,layer}
    provider.errorEvent.addEventListener(e=>{
      if (active[slot]?.layer !== layer) return
      if (e.timesRetried===0 && e.error?.statusCode>=500) { e.retry=true; return }
      errors.add(slot)
      message()
    })
    stack.add(layer,slot==='base'?1:undefined)
  }
  function raise() {
    for (const id of [...state.order].reverse())
      for (const layer of active[id] ? [active[id].layer] : bird.layers(id)) stack.raiseToTop(layer)
    if (bird.border()) stack.raiseToTop(bird.border())
    if (active.nazivi) stack.raiseToTop(active.nazivi.layer)
  }
  function tone() {
    const layer=active.base.layer, f=state.mute/100
    layer.saturation=1-f
    layer.contrast=1-.48*f
    // Uz tamnu temu svetla mapa je prigušena, da ne blešti oko tamnih kartica. Satelit i noć su već tamni.
    const dark=document.documentElement.dataset.tema==='tamna' && state.base==='karta'
    layer.brightness=(1+.10*f)*(dark?.6:1)
    get('mute').value=state.mute
    get('mute-percent').textContent=state.mute+'%'
    for (const t of ['vode','zastita','svet']) if (active[t]) active[t].layer.alpha=state.alpha[t]/100
  }
  function pins() {
    if (state.iba && !sitePins.length) {
      sites.forEach(([name,lon,lat],index)=>{
        const e=viewer.entities.add({
          position:Cesium.Cartesian3.fromDegrees(lon,lat),properties:{iba:index},name,
          point:{pixelSize:12,color:Cesium.Color.fromCssColorString('#6933a8'),outlineColor:Cesium.Color.WHITE,
            outlineWidth:2,disableDepthTestDistance:Infinity,distanceDisplayCondition:new Cesium.DistanceDisplayCondition(0,2400000)},
          label:{text:name,font:'bold 14px sans-serif',fillColor:Cesium.Color.WHITE,showBackground:true,
            backgroundColor:Cesium.Color.fromCssColorString('#361557dd'),pixelOffset:new Cesium.Cartesian2(0,-21),
            disableDepthTestDistance:Infinity,distanceDisplayCondition:new Cesium.DistanceDisplayCondition(0,110000)}
        })
        sitePins.push(e)
      })
    }
    const a=state.alpha.iba/100
    for(const e of sitePins) {
      e.show=state.iba
      e.point.color=Cesium.Color.fromCssColorString('#6933a8').withAlpha(a)
      e.point.outlineColor=Cesium.Color.WHITE.withAlpha(a)
    }
  }
  // hide: osetljiva vrsta čije prijave ne prikazujemo ni u Srbiji ni u svetu.
  function sync(taxon=species,rich=all,hide=secret) {
    species=taxon
    all=rich
    secret=hide
    install('base',state.base)
    install('nazivi',state.nazivi?'nazivi':null,.94)
    install('vode',state.vode?'vode':null)
    install('zastita',state.zastita?'zastita':null)
    const world=state.svet && !all && !secret && species
    install('svet',world?'svet':null,1,world?species:'')
    raise()
    tone()
    pins()
    const rows=bird.state()
    for (const t of ['vode','zastita','iba']) rows[t]={on:state[t]}
    rows.svet={on:state.svet,hidden:all,available:!!species && !secret,why:secret?'mesta prijava ne prikazujemo, radi zaštite':'nema svetske karte prijava'}
    for (const t in rows) rows[t].alpha=state.alpha[t]
    update(rows,state.order,bird.heading())
    get('iba-info').hidden=!state.iba
    get('park-note').hidden=!state.zastita
    for(const el of document.querySelectorAll('[data-base]'))el.setAttribute('aria-pressed',String(el.dataset.base===state.base))
    get('nazivi').checked=state.nazivi
    save()
  }
  for(const btn of document.querySelectorAll('[data-base]')) btn.onclick=()=>{state.base=btn.dataset.base;sync()}
  get('nazivi').onchange=()=>{state.nazivi=get('nazivi').checked;sync()}
  document.addEventListener('tema',()=>sync())
  get('mute').oninput=()=>{state.mute=+get('mute').value;sync()}
  // Uključi ili isključi više slojeva odjednom: { iba: true, svet: false }.
  function set(values,notify=true) {
    Object.assign(state,values)
    sync()
    if (notify) onToggle()
  }
  const save=()=>{try{localStorage.setItem(key,JSON.stringify(state))}catch{}}
  const row=(id,name,input,extra)=>({id,name,input:input||'sloj-'+id,swatch:id,extra,surface:ORDER.includes(id)})
  const update=createLayerList(get('layer-list'),[
    {title:'Za izabranu pticu',note:'Menja se kad izabereš drugu pticu.',bird:true,items:[
      row('prac','Praćene ptice'),row('seobe','Seobe po regionima'),row('odm','Mesta na seobi'),
      row('svet','Prijave vrste u svetu · GBIF','svet'),row('gn','Gnežđenje'),row('obs','Gde je viđena'),
    ]},
    {title:'Područja u Srbiji',note:'Ista su za svaku pticu i crtaju se preko njenih podataka.',items:[
      row('iba','IBA područja Srbije','iba',get('iba-info')),
      row('zastita','Zaštićena područja','zastita',get('park-note')),row('vode','Plavne zone i bare','vode'),
    ]},
  ],{
    toggle(id,on) {
      if (!toggles.includes(id)) return bird.toggle(id,on)
      set({[id]:on})
    },
    alpha(id,value) {
      state.alpha[id]=value
      save()
      if (id==='iba') pins()
      else if (active[id]) active[id].layer.alpha=value/100
      else bird.alpha(id)
    },
    order(ids) {state.order=ids;raise();save()},
    zoom:id=>bird.zoom(id),
  })
  get('layers-reset').onclick=()=>{
    Object.assign(state,{vode:false,svet:false,zastita:false,iba:false,order:[...ORDER],alpha:{...ALPHA}})
    bird.reset()
  }
  const options=sites.map(([s],i)=>[s,i]).sort((a,b)=>a[0].localeCompare(b[0],'sr-Latn'))
  for (const [name,i] of options)get('iba-list').add(new Option(name,String(i)))
  get('iba-list').onchange=e=>{
    if (!e.target.value) return
    const i=+e.target.value
    e.target.value=''
    onLocate(i)
  }
  async function identify(lon,lat) {
    const pad=Math.min(.5,viewer.camera.positionCartographic.height/240000)
    const params = new URLSearchParams({
      geometry:[lon,lat].join(','),geometryType:'esriGeometryPoint',sr:4326,layers:'all:0,1',
      tolerance:3,mapExtent:[lon-pad,lat-pad,lon+pad,lat+pad].join(','),imageDisplay:'1024,1024,96',
      returnGeometry:false,f:'json',
    })
    const r=await fetch(wdpa+'/identify?'+params,{signal:AbortSignal.timeout(10000)})
    if(!r.ok) throw Error('Protected Planet')
    const result=await r.json()
    if(!Array.isArray(result.results))throw Error('Protected Planet')
    return result.results.map(s=>({name:s.value,type:document.documentElement.lang.startsWith('en') && s.attributes['English Designation'] || s.attributes.Designation,site:s.attributes['Site ID']}))
  }
  return {state,sync,set,raise,identify,active,alpha:id=>state.alpha[id]/100}
}
