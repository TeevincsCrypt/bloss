/** The look of every screen: black glass with one cut corner, gold hairlines, violet light. Scoped under `.bloss`. */
export const CSS = `
@font-face{font-family:"BlossDisplay";src:url("@project/assets/fonts/orbitron-latin-900-normal.woff2") format("woff2");font-weight:900;font-display:swap}
@font-face{font-family:"BlossDisplay";src:url("@project/assets/fonts/orbitron-latin-600-normal.woff2") format("woff2");font-weight:600;font-display:swap}
@font-face{font-family:"BlossBody";src:url("@project/assets/fonts/rajdhani-latin-500-normal.woff2") format("woff2");font-weight:500;font-display:swap}
@font-face{font-family:"BlossBody";src:url("@project/assets/fonts/rajdhani-latin-700-normal.woff2") format("woff2");font-weight:700;font-display:swap}
.bloss{--gold:#ffb52e;--pale:#ffe2a0;--ink:#f5f0ff;--dim:#b3a9cc;--violet:#a06bff;--red:#ff4456;--green:#4dffb0;--plate:rgba(12,9,20,.8);--line:rgba(255,181,46,.42);--level:#a06bff;
 --t:max(20px,env(safe-area-inset-top));--r:max(22px,env(safe-area-inset-right));--b:max(20px,env(safe-area-inset-bottom));--l:max(22px,env(safe-area-inset-left));
 position:absolute;inset:0;z-index:1000;pointer-events:none;overflow:hidden;color:var(--ink);font:500 17px/1.3 "BlossBody",system-ui,sans-serif;font-variant-numeric:tabular-nums;container-type:size;user-select:none;-webkit-user-select:none}
.bloss *{box-sizing:border-box;margin:0;padding:0}
.bloss [hidden]{display:none!important}
.bloss button{font:600 15px/1 "BlossDisplay",system-ui,sans-serif;color:var(--ink);background:none;border:0;cursor:pointer;pointer-events:auto;letter-spacing:.06em}
.bloss button:focus-visible,.bloss input:focus-visible{outline:2px solid var(--pale);outline-offset:3px}
.bloss .plate{background:linear-gradient(225deg,transparent 9.9px,var(--line) 9.9px 11.4px,transparent 11.4px),linear-gradient(45deg,transparent 9.9px,var(--line) 9.9px 11.4px,transparent 11.4px),var(--plate);border:1px solid var(--line);clip-path:polygon(0 0,calc(100% - 14px) 0,100% 14px,100% 100%,14px 100%,0 calc(100% - 14px))}
.bloss .label{font:600 11px/1.2 "BlossDisplay",system-ui,sans-serif;letter-spacing:.14em;color:var(--dim)}
.bloss .display{font-family:"BlossDisplay",system-ui,sans-serif;font-weight:900}

/* menus */
.bloss .screen{position:absolute;inset:0;display:flex;pointer-events:auto}
.bloss .title{background:linear-gradient(90deg,rgba(6,4,12,.94),rgba(6,4,12,.72) 34%,rgba(6,4,12,0) 66%);flex-direction:column;justify-content:center;gap:clamp(8px,2.2cqh,20px);padding:var(--t) var(--r) var(--b) clamp(24px,6cqw,96px)}
.bloss .logo{font:900 clamp(56px,min(13cqw,24cqh),176px)/.86 "BlossDisplay",system-ui,sans-serif;letter-spacing:-.02em;background:linear-gradient(178deg,#fff3cf 12%,#ffb52e 48%,#a85f0c 92%);-webkit-background-clip:text;background-clip:text;color:transparent;filter:drop-shadow(0 0 26px rgba(160,90,255,.55))}
.bloss .tagline{font:700 clamp(16px,2.2cqw,25px)/1.2 "BlossBody",system-ui,sans-serif;letter-spacing:.06em;color:var(--pale)}
.bloss .menu{display:flex;flex-direction:column;align-items:flex-start;gap:4px}
.bloss .menu button{padding:11px 18px 11px 0;font-size:clamp(15px,1.7cqw,20px);color:var(--dim);transition:color .15s,transform .15s}
.bloss .menu button:hover,.bloss .menu button:focus-visible{color:var(--ink);transform:translateX(8px)}
.bloss .primary{background:var(--gold)!important;color:#160c02!important;clip-path:polygon(0 0,calc(100% - 14px) 0,100% 14px,100% 100%,14px 100%,0 calc(100% - 14px));padding:17px 44px!important;font:900 clamp(18px,2cqw,24px)/1 "BlossDisplay",system-ui,sans-serif!important;transition:background .15s}
.bloss .primary:hover{background:var(--pale)!important}
.bloss .menu .primary:hover{transform:none}
.bloss .shift{display:flex;align-items:center;gap:6px;width:min(460px,86cqw);padding:10px 8px}
.bloss .shift>div{flex:1;text-align:center}
.bloss .shift b{display:block;font:600 clamp(15px,1.7cqw,19px)/1.25 "BlossDisplay",system-ui,sans-serif;color:var(--pale)}
.bloss .shift button{width:48px;height:48px;font-size:22px;color:var(--gold)}
.bloss .shift button:disabled{opacity:.25;cursor:default}
.bloss .records{display:flex;flex-wrap:wrap;gap:8px 28px;max-width:640px}
.bloss .records b,.bloss .purse{display:block;font:600 19px/1.3 "BlossDisplay",system-ui,sans-serif;color:var(--ink)}
.bloss .purse{color:var(--gold)}
.bloss .modal{align-items:center;justify-content:center;background:rgba(5,3,10,.72);padding:16px}
.bloss .lost{background:#05030a}
.bloss .card{width:min(880px,100%);max-height:100%;overflow:auto;padding:clamp(18px,3.2cqh,34px) clamp(18px,3cqw,40px);display:flex;flex-direction:column;gap:clamp(10px,2cqh,20px);--plate:rgba(13,9,22,.95);scrollbar-color:var(--gold) transparent}
.bloss .card h2{font:900 clamp(24px,3.6cqw,40px)/1 "BlossDisplay",system-ui,sans-serif;color:var(--pale)}
.bloss .head{display:flex;justify-content:space-between;align-items:center;gap:16px}
.bloss .secondary{padding:14px 20px;border:1px solid var(--line);color:var(--pale);transition:background .15s}
.bloss .secondary:hover{background:rgba(255,181,46,.16)}
.bloss .row{display:flex;flex-wrap:wrap;gap:12px;align-items:center}
.bloss .keys{display:grid;grid-template-columns:repeat(auto-fit,minmax(230px,1fr));gap:9px 26px}
.bloss .keys>div{display:flex;align-items:center;gap:12px}
.bloss kbd{display:inline-block;min-width:32px;padding:6px 9px;text-align:center;border:1px solid var(--line);background:rgba(255,181,46,.12);color:var(--pale);font:600 12px/1 "BlossDisplay",system-ui,sans-serif;white-space:nowrap}
.bloss .rules{display:grid;gap:8px;list-style:none}
.bloss .rules b{color:var(--gold)}
.bloss .shop{display:grid;grid-template-columns:repeat(auto-fit,minmax(236px,1fr));gap:12px}
.bloss .item{padding:14px 16px;display:grid;gap:7px;--plate:rgba(255,255,255,.035)}
.bloss .item h3{font:600 16px/1.2 "BlossDisplay",system-ui,sans-serif;color:var(--pale)}
.bloss .item p{color:var(--dim);min-height:2.6em}
.bloss .pips{display:flex;gap:5px}
.bloss .pips i{height:6px;flex:1;background:rgba(255,255,255,.14)}
.bloss .pips i.on{background:var(--gold)}
.bloss .item button{padding:13px;border:1px solid var(--line);color:var(--pale)}
.bloss .item button:hover:not(:disabled){background:var(--gold);color:#160c02}
.bloss .item button:disabled{opacity:.45;cursor:default}
.bloss .item.bought{animation:bloss-buy .5s}
@keyframes bloss-buy{0%{background-color:rgba(255,181,46,.7)}}
.bloss .sliders{display:grid;gap:10px;max-width:460px}
.bloss .sliders label{display:grid;grid-template-columns:150px 1fr;align-items:center;gap:14px;min-height:32px}
.bloss input[type=range]{accent-color:var(--gold);width:100%;pointer-events:auto}
.bloss .about{display:grid;gap:7px;color:var(--dim)}
.bloss .about b{color:var(--ink)}

/* line-up */
.bloss .crew{background:linear-gradient(90deg,rgba(6,4,12,.9),rgba(6,4,12,.66) 32%,rgba(6,4,12,0) 58%);flex-direction:column;justify-content:center;gap:clamp(8px,2.4cqh,22px);padding:var(--t) var(--r) var(--b) clamp(24px,6cqw,96px)}
.bloss .who{display:grid;gap:5px;width:min(460px,46cqw);font-size:clamp(15px,1.6cqw,20px)}
.bloss .who b{font-size:clamp(40px,8cqw,104px);line-height:.95;color:var(--pale)}
.bloss .who .good::before,.bloss .who .bad::before{display:inline-block;width:1.2em;font-weight:700}
.bloss .who .good{color:var(--green)}
.bloss .who .good::before{content:"+"}
.bloss .who .bad{color:#ffb27a}
.bloss .who .bad::before{content:"\\2212"}
.bloss .faces{display:flex;gap:8px;width:min(520px,48cqw)}
.bloss .face{flex:1;min-width:0;aspect-ratio:3/4;max-height:26cqh;display:flex;align-items:flex-end;justify-content:center;border:2px solid rgba(255,255,255,.2);background:#1a1428 center/cover;padding:0;opacity:.75;transition:opacity .15s,border-color .15s,transform .15s}
.bloss .face span{width:100%;padding:6px 0;background:rgba(6,4,12,.78);font-size:clamp(9px,1cqw,12px);letter-spacing:.04em}
.bloss .face:hover{opacity:1}
.bloss .face.on{opacity:1;border-color:var(--gold);transform:translateY(-6px)}
.bloss .face.on span{background:var(--gold);color:#160c02}
.bloss .face-shade{background-image:url("@project/assets/images/crew-shade.jpg")}
.bloss .face-ruby{background-image:url("@project/assets/images/crew-ruby.jpg")}
.bloss .face-titan{background-image:url("@project/assets/images/crew-titan.jpg")}
.bloss .face-pixel{background-image:url("@project/assets/images/crew-pixel.jpg")}
.bloss .face-ace{background-image:url("@project/assets/images/crew-ace.jpg")}

/* hideout */
.bloss .stand{width:min(430px,42cqw)}
.bloss .stand b{font-size:clamp(28px,4.6cqw,60px);line-height:1}
.bloss .chips{display:grid;grid-template-columns:repeat(6,minmax(0,52px));gap:6px}
.bloss .chip{height:36px;border:1px solid rgba(255,255,255,.34);background:rgba(10,7,18,.7)}
.bloss .chip.have{background:var(--gold);border-color:var(--gold)}
.bloss .chip.on{outline:2px solid var(--ink);outline-offset:2px}
.bloss .home .secondary{background:rgba(10,7,18,.7);min-width:52px}

/* result */
.bloss .result h2{font-size:clamp(28px,5.6cqw,62px)}
.bloss .result.failed h2{color:var(--red)}
.bloss .total{font:900 clamp(34px,6cqw,64px)/1 "BlossDisplay",system-ui,sans-serif;color:var(--gold)}
.bloss .stats{display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:12px 20px}
.bloss .stats b{display:block;font:600 21px/1.35 "BlossDisplay",system-ui,sans-serif}
.bloss .lines{display:grid;gap:3px;max-width:520px}
.bloss .lines>div{display:flex;justify-content:space-between;gap:20px}
.bloss .lines .bonus{color:var(--green)}
.bloss .badges{display:flex;flex-wrap:wrap;gap:8px}
.bloss .badges span{padding:8px 13px;border:1px solid var(--gold);color:var(--pale);background:rgba(255,181,46,.14);font:600 13px/1 "BlossDisplay",system-ui,sans-serif}

/* films */
.bloss .cinematic{position:absolute;inset:0;pointer-events:none}
.bloss .cinematic>i{position:absolute;left:0;right:0;height:11cqh;background:#000}
.bloss .bar-top{top:0;animation:bloss-top .5s}
.bloss .bar-bottom{bottom:0;animation:bloss-bottom .5s}
@keyframes bloss-top{0%{transform:translateY(-100%)}}
@keyframes bloss-bottom{0%{transform:translateY(100%)}}
.bloss .place{position:absolute;left:clamp(24px,6cqw,96px);bottom:22cqh;text-shadow:0 2px 14px #000,0 0 3px #000;animation:bloss-place .7s cubic-bezier(.2,.9,.3,1)}
.bloss .place .label{font-size:14px;color:var(--gold)}
.bloss .place b{display:block;font-size:clamp(30px,6cqw,78px);line-height:1.05;color:var(--pale)}
.bloss .place p{font-weight:700;font-size:clamp(15px,1.8cqw,22px)}
@keyframes bloss-place{0%{opacity:0;transform:translateX(-30px)}}
.bloss .filmlogo{position:absolute;inset:0;display:grid;place-content:center;justify-items:center;gap:10px;text-align:center;animation:bloss-smash .32s cubic-bezier(.1,.9,.2,1),bloss-gone .6s 1.9s forwards}
.bloss .filmlogo .logo{font-size:clamp(76px,19cqw,280px)}
@keyframes bloss-smash{0%{opacity:0;transform:scale(1.7)}}
@keyframes bloss-gone{to{opacity:0}}
.bloss .subtitle{position:absolute;bottom:12.5cqh;left:50%;transform:translateX(-50%);width:min(900px,88cqw);text-align:center;font-weight:700;font-size:clamp(17px,2.1cqw,27px);line-height:1.25;text-shadow:0 1px 8px #000,0 0 3px #000}
.bloss .skip{position:absolute;right:var(--r);bottom:4cqh}

/* hud */
.bloss .hud{position:absolute;inset:0}
.bloss .hud>*{position:absolute}
.bloss .mission{top:var(--t);left:var(--l);padding:12px 16px;width:min(270px,40cqw);display:grid;gap:7px}
.bloss .mission .goal{font-weight:700;font-size:18px;line-height:1.15}
.bloss .loot{display:grid;gap:1px;font-size:15px;line-height:1.25;color:var(--pale);list-style:none;max-height:36cqh;overflow:hidden}
.bloss .loot li{display:flex;justify-content:space-between;gap:10px}
.bloss .loot li.new{animation:bloss-new .7s}
@keyframes bloss-new{0%{transform:translateX(-14px);color:#fff;background:rgba(255,181,46,.5)}}
.bloss .bar{position:relative;height:6px;background:rgba(255,255,255,.14)}
.bloss .bar>i{position:absolute;inset:0;background:var(--fill,var(--gold));transform-origin:left;transform:scaleX(var(--v,0))}
.bloss .money{top:var(--t);right:var(--r);padding:12px 18px;text-align:right;display:grid;gap:2px}
.bloss .money .value{font:900 clamp(22px,3cqw,34px)/1.1 "BlossDisplay",system-ui,sans-serif;color:var(--gold)}
.bloss .money .time{font:600 clamp(16px,2cqw,22px)/1.2 "BlossDisplay",system-ui,sans-serif}
.bloss .money .time.low{color:var(--red);animation:bloss-pulse 1s infinite}
@keyframes bloss-pulse{50%{opacity:.45}}
.bloss .greed{bottom:var(--b);left:50%;transform:translateX(-50%);width:min(520px,62cqw);display:grid;gap:6px}
.bloss .greed .top{display:flex;justify-content:space-between;align-items:baseline;text-shadow:0 1px 6px #000}
.bloss .greed .level{font:900 clamp(14px,1.8cqw,20px)/1 "BlossDisplay",system-ui,sans-serif;color:var(--level)}
.bloss .greed .cells{display:grid;grid-template-columns:repeat(5,1fr);gap:4px}
.bloss .greed .cells div{height:14px;background:rgba(10,7,18,.78);border:1px solid rgba(255,255,255,.26);position:relative;overflow:hidden;transform:skewX(-18deg)}
.bloss .greed .cells i{position:absolute;inset:0;transform-origin:left;transform:scaleX(var(--v,0));background:var(--level);transition:transform .45s cubic-bezier(.2,.9,.3,1)}
.bloss .greed .cells i.next{opacity:.38;transition:none}
.bloss .prompt{bottom:calc(var(--b) + 74px);left:50%;transform:translateX(-50%);padding:11px 20px;min-width:290px;max-width:92cqw;display:grid;gap:7px;justify-items:center;text-align:center}
.bloss .prompt .what{font-weight:700;font-size:20px;display:flex;gap:11px;align-items:center}
.bloss .prompt .detail{color:var(--dim)}
.bloss .prompt .detail.warn{color:#ffb27a}
.bloss .prompt .dare{width:100%;display:grid;gap:5px;justify-items:center;padding:9px 14px;background:rgba(255,181,46,.16);border:1px solid var(--gold);font-family:inherit;letter-spacing:0;touch-action:none;animation:bloss-dare 1.1s ease-in-out infinite alternate}
.bloss .prompt .dare b{display:flex;gap:10px;align-items:center;font:900 19px/1 "BlossDisplay",system-ui,sans-serif;color:var(--gold)}
.bloss .prompt .dare .stake{font:700 16px/1.2 "BlossBody",system-ui,sans-serif}
.bloss .prompt .dare small{font:500 14px/1.25 "BlossBody",system-ui,sans-serif;color:var(--ink)}
.bloss .prompt .bar{width:100%;height:9px}
.bloss .eye{top:23cqh;left:50%;transform:translateX(-50%);width:230px;display:grid;gap:6px;justify-items:center;text-shadow:0 1px 6px #000;transition:opacity .2s}
.bloss .eye .who{font:600 13px/1 "BlossDisplay",system-ui,sans-serif;letter-spacing:.05em}
.bloss .eye .bar{width:100%;height:9px;border:1px solid rgba(255,255,255,.4)}
.bloss .banner{top:calc(var(--t) + 4px);left:50%;transform:translateX(-50%);padding:12px 28px;text-align:center;max-width:min(560px,calc(100cqw - 620px));min-width:270px;border-color:var(--level);animation:bloss-in .28s cubic-bezier(.2,1.3,.4,1)}
@keyframes bloss-in{0%{opacity:0;transform:translate(-50%,-22px)}}
.bloss .banner .big{font:900 clamp(15px,2cqw,23px)/1.15 "BlossDisplay",system-ui,sans-serif;color:var(--level)}
.bloss .banner.red{border-color:var(--red)}
.bloss .banner.red .big{color:var(--red)}
.bloss .banner.gold .big{color:var(--gold)}
.bloss .caption{bottom:var(--b);left:var(--l);color:var(--ink);font-style:italic;text-shadow:0 1px 5px #000,0 0 2px #000;max-width:min(300px,17cqw)}
.bloss .hints{bottom:var(--b);right:var(--r);display:grid;gap:7px;justify-items:end;font-size:15px;text-shadow:0 1px 5px #000}
.bloss .hints>div{display:flex;gap:9px;align-items:center}
.bloss .marker{left:0;top:0;width:0;height:0}
.bloss .marker>div{position:absolute;transform:translate(-50%,-50%);display:grid;justify-items:center;gap:3px;font:600 12px/1 "BlossDisplay",system-ui,sans-serif;color:var(--green);text-shadow:0 1px 5px #000;white-space:nowrap}
.bloss .marker.gold>div{color:var(--gold)}
.bloss .marker.gold i{border-color:var(--gold)!important}
.bloss .marker i{width:15px;height:15px;border:3px solid var(--green);transform:rotate(45deg)}
.bloss .count{top:31cqh;left:50%;transform:translateX(-50%);display:grid;justify-items:center;gap:6px;text-shadow:0 2px 12px #000}
.bloss .count .n{font:900 clamp(54px,11cqw,112px)/1 "BlossDisplay",system-ui,sans-serif;color:var(--green)}
.bloss .count.slow .n{color:var(--red)}
.bloss .count.stop .n{color:var(--gold)}
.bloss .count .s{font:600 15px/1.2 "BlossDisplay",system-ui,sans-serif}
.bloss .vignette{inset:0;opacity:var(--o,0);box-shadow:inset 0 0 16cqw 3cqw var(--red);pointer-events:none}
.bloss .look{top:44%;left:50%;transform:translateX(-50%);padding:12px 20px}
.bloss .fade{position:absolute;inset:0;background:#05030a;opacity:var(--o,0);pointer-events:none;transition:opacity .35s}
.bloss .loading{position:absolute;inset:0;background:#07050d;display:grid;place-content:center;justify-items:center;gap:14px;pointer-events:auto}

/* touch */
.bloss .touch{inset:auto calc(var(--r) - 4px) calc(var(--b) + 4px) auto;display:grid;grid-template-columns:repeat(2,auto);gap:12px;justify-items:center;align-items:center}
.bloss .touch button,.bloss .pausebtn{touch-action:none;width:66px;height:66px;border-radius:50%;background:rgba(12,9,20,.66);border:1px solid var(--line);font-size:11px;letter-spacing:.02em;padding:0}
.bloss .touch .main{width:90px;height:90px;background:var(--gold);color:#160c02;font-size:14px}
.bloss .touch button.on{background:rgba(160,107,255,.6)}
.bloss .pausebtn{top:var(--t);right:var(--r);width:48px;height:48px;pointer-events:auto}
.bloss.touching .money{right:calc(var(--r) + 60px)}
.bloss.touching .hints{display:none!important}
.bloss.touching .greed{width:min(360px,40cqw)}
@keyframes bloss-dare{from{background:rgba(255,181,46,.1)}to{background:rgba(255,181,46,.28)}}
@container (max-width:900px){
 .bloss .banner{top:calc(var(--t) + 108px);max-width:92cqw}
 .bloss .mission{padding:9px 12px;gap:5px}
 .bloss .mission .goal{font-size:15px}
 .bloss .hints{display:none}
 .bloss .caption{bottom:calc(var(--b) + 150px);left:50%;transform:translateX(-50%);max-width:80cqw;text-align:center}
 .bloss .eye{top:32cqh}
}
@container (max-height:520px){
 .bloss .loot{display:none}
 .bloss .caption{display:none}
 .bloss .eye{top:26cqh}
 .bloss .records{display:none}
 .bloss .menu button{padding:7px 14px 7px 0}
 .bloss .primary{padding:12px 34px!important}
 .bloss .menu{display:grid;grid-template-columns:repeat(2,max-content);gap:0 26px;justify-items:start}
 .bloss .menu .primary{grid-column:1/-1;justify-self:start}
 .bloss .chips{grid-template-columns:repeat(6,minmax(0,40px))}
 .bloss .chip{height:32px}
}
@container (max-height:345px){
 .bloss .touch{gap:8px}
 .bloss .touch button{width:54px;height:54px}
 .bloss .touch .main{width:72px;height:72px}
}
@container (max-height:520px) and (min-aspect-ratio:1/1){
 .bloss .mission{max-width:30cqw}
 .bloss .prompt{padding:7px 16px;gap:4px}
 .bloss .prompt .dare{padding:7px 12px;gap:4px}
 .bloss .banner{top:var(--t);left:calc(50% + 22px);width:max-content;min-width:0;max-width:min(38cqw,380px);padding:7px 14px;font-size:14px;line-height:1.2}
}
@container (max-aspect-ratio:1/1){
 .bloss .crew{background:linear-gradient(0deg,rgba(6,4,12,.94) 30%,rgba(6,4,12,0) 62%);justify-content:flex-end}
 .bloss .who,.bloss .faces{width:100%}
 .bloss .face{max-height:16cqh}
 .bloss .title{background:linear-gradient(180deg,rgba(6,4,12,.8),rgba(6,4,12,.5))}
 .bloss.touching .greed{bottom:calc(var(--b) + 200px);width:80cqw}
 .bloss.touching .prompt{bottom:calc(var(--b) + 260px)}
 .bloss.touching .banner{top:calc(var(--t) + 150px)}
}
@media (prefers-reduced-motion:reduce){.bloss *{animation:none!important;transition:none!important}}
`;
