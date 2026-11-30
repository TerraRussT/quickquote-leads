/* Four Seasons configurator: drawn scene renderer.
   Ported from WebWright site/scene.js (RPS Software). Changes for Four Seasons:
   - styles are studio | cathedral | victorian (lean-to, gable, faceted front)
   - walls are kneewall | fullglass | solidsides, built as aluminum panels in
     the frame colour rather than brick
   - roof is glass | panel (insulated aluminum panel roof with standing seams)
   It is used whenever no photo render exists for the chosen option.

   Original notes:
   WebWright scene renderer.
   Draws a conservatory over a photograph of a house, in the photo's own
   perspective. Each photo carries a camera calibrated from its brickwork
   (two vanishing points plus the brick course scale), so the conservatory
   is built in metres in the house's own frame and projected with that
   camera: X runs along the wall, Y is up, Z comes out from the wall
   towards the garden. The model is deliberately generic in size; what
   changes as the buyer clicks through options is style, base, glazing,
   frame colour and side walls. */
/* US houses: AI-generated photos, mirrored, calibrated from their siding
   (vanishing points) and an 80in patio door (scale). See cal notes in
   FourSeasons-Render-Package. Must match render/houses_us.json. */
/* The ranch is parked for now (its low eaves make the tie-in hard to sell in a
   demo). To bring it back, move RANCH into HOUSES and add it back to
   render/houses_us.json from houses_us_ranch.json. */
var RANCH = {
  ranch: {
    label: 'Ranch', img: '/configurator/houses/ranch.jpg', W: 1600, H: 893,
    view: [250, 0, 1270, 893],
    cam: {cx: 800.0, f: 1109.77, yh: 484.56, ex: [0.782612, 0.62251], ez: [0.62251, -0.782612], r0: -3.33559, fw0: 9.32426, hc: 0.96989},
    xc: 5.6, he: 2.1, pitch: { studio: 8, cathedral: 15, victorian: 18 },
    eave: { z: 0.33, gb: 2.51, gt: 2.65, soffit: 2.47, pitch: 22.6, x0: -1, x1: 15.5 },
    sun: [0.55, 0.62, 0.56], amb: 0.6
  }
};
var HOUSES = {
  colonial: {
    label: 'Colonial', img: '/configurator/houses/colonial.jpg', W: 1600, H: 893,
    view: [330, 0, 1270, 893],
    cam: {cx: 800.0, f: 1155.36, yh: 536.26, ex: [0.745497, 0.666509], ez: [0.666509, -0.745497], r0: -2.65547, fw0: 10.5069, hc: 1.55905},
    xc: 7.7, pitch: { studio: 9 },
    sun: [0.55, 0.62, 0.56], amb: 0.72
  }
};

/* ---------- small maths ---------- */
function add(a,b){ return [a[0]+b[0], a[1]+b[1], a[2]+b[2]]; }
function sub(a,b){ return [a[0]-b[0], a[1]-b[1], a[2]-b[2]]; }
function mul(a,k){ return [a[0]*k, a[1]*k, a[2]*k]; }
function dot(a,b){ return a[0]*b[0] + a[1]*b[1] + a[2]*b[2]; }
function cross(a,b){ return [a[1]*b[2]-a[2]*b[1], a[2]*b[0]-a[0]*b[2], a[0]*b[1]-a[1]*b[0]]; }
function unit(a){ var l = Math.hypot(a[0],a[1],a[2]) || 1; return [a[0]/l, a[1]/l, a[2]/l]; }
function lerp3(a,b,t){ return [a[0]+(b[0]-a[0])*t, a[1]+(b[1]-a[1])*t, a[2]+(b[2]-a[2])*t]; }
function centroid(pts){ var c=[0,0,0]; pts.forEach(function(p){ c=add(c,p); }); return mul(c, 1/pts.length); }

function hex2rgb(h){ h=h.replace('#',''); return [parseInt(h.slice(0,2),16), parseInt(h.slice(2,4),16), parseInt(h.slice(4,6),16)]; }
function rgb2hex(r){ return '#' + r.map(function(v){ v = Math.max(0, Math.min(255, Math.round(v))); return (v<16?'0':'') + v.toString(16); }).join(''); }
function shade(h,k){ return rgb2hex(hex2rgb(h).map(function(v){ return v*k; })); }
function mix(a,b,t){ var x=hex2rgb(a), y=hex2rgb(b); return rgb2hex(x.map(function(v,i){ return v+(y[i]-v)*t; })); }
function lum(h){ var r=hex2rgb(h); return (0.2126*r[0]+0.7152*r[1]+0.0722*r[2])/255; }

function rng(seed){ return function(){ seed |= 0; seed = seed + 0x6D2B79F5 | 0; var t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

function makeCam(c){
  var a = c.r0*c.ex[0] + c.fw0*c.ex[1], b = c.r0*c.ez[0] + c.fw0*c.ez[1];
  return {
    pos: [-a, c.hc, -b], f: c.f,
    p: function(v){
      var r = c.r0 + v[0]*c.ex[0] + v[2]*c.ez[0], fw = c.fw0 + v[0]*c.ex[1] + v[2]*c.ez[1];
      return [c.cx + c.f*r/fw, c.yh + c.f*(c.hc - v[1])/fw, fw];
    }
  };
}

/* ---------- SVG writer ---------- */
function Pen(cam){ this.cam = cam; this.o = []; }
Pen.prototype.pts = function(list){
  var cam = this.cam;
  return list.map(function(v){ var q = cam.p(v); return q[0].toFixed(1)+','+q[1].toFixed(1); }).join(' ');
};
Pen.prototype.poly = function(list, attrs){ this.o.push('<polygon points="'+this.pts(list)+'" '+attrs+'/>'); };
Pen.prototype.line = function(a, b, wM, col, extra){
  var p = this.cam.p(a), q = this.cam.p(b);
  var w = Math.max(0.6, this.cam.f * wM / ((p[2]+q[2])/2));
  this.o.push('<line x1="'+p[0].toFixed(1)+'" y1="'+p[1].toFixed(1)+'" x2="'+q[0].toFixed(1)+'" y2="'+q[1].toFixed(1)+'" stroke="'+col+'" stroke-width="'+w.toFixed(2)+'" '+(extra||'')+'/>');
};
Pen.prototype.raw = function(s){ this.o.push(s); };
/* a flat bar lying in a plane with normal n: drawn as a true quad so it
   foreshortens with the roof instead of keeping a fixed screen width */
Pen.prototype.bar = function(a, b, wM, n, fill, stroke, extra){
  var d = unit(cross(n, sub(b, a))), h = mul(d, wM/2);
  this.poly([add(a,h), add(b,h), sub(b,h), sub(a,h)], 'fill="'+fill+'"'+(stroke ? ' stroke="'+stroke+'" stroke-width=".6"' : '')+' '+(extra||''));
};

/* A flat panel in 3D: point = O + s*S + t*T */
function Panel(O, S, T){ this.O=O; this.S=S; this.T=T; this.n = unit(cross(S,T)); }
Panel.prototype.at = function(s,t){ return add(this.O, add(mul(this.S,s), mul(this.T,t))); };
Panel.prototype.rect = function(s0,t0,s1,t1){ return [this.at(s0,t0), this.at(s1,t0), this.at(s1,t1), this.at(s0,t1)]; };
Panel.prototype.poly = function(st){ var self=this; return st.map(function(q){ return self.at(q[0],q[1]); }); };
Panel.prototype.off = function(d){ return new Panel(add(this.O, mul(this.n,d)), this.S, this.T); };

var UID = 0;

function render(svg, o){
  var H = HOUSES[o.house] || HOUSES.colonial;
  var cam = makeCam(H.cam);
  var pen = new Pen(cam);
  var uid = 'w' + (++UID);
  var sun = unit(H.sun);
  var litRef = dot([0,0,1], sun);
  function faceK(n){ return Math.min(1.12, H.amb + (1-H.amb) * Math.max(0, dot(n, sun)) / litRef); }

  /* generic footprint and heights, in metres */
  var W = 3.6, D = 3.0, CANT = 1.0;
  var xc = H.xc, x0 = xc - W/2, x1 = xc + W/2;
  var hb = o.walls === 'fullglass' ? 0.10 : 0.61;   // 24in aluminum knee wall, or a low cill for full glass
  var style = ({ studio: 'leanto', cathedral: 'gable', victorian: 'victorian' })[o.style] || o.style;
  /* Studio and Cathedral are North American sunrooms: taller glass, big panes,
     slim frames, quad sliding doors, a deep roof edge, no transoms or finials.
     Victorian stays a conservatory (Four Seasons sell it as one). */
  var us = style !== 'victorian';
  var panelRoof = o.roof === 'panel';
  var He = H.he || (us ? 2.44 : 2.36);                // top of the window frames (a house can lower it)
  var Rf = He + (us && panelRoof ? 0.2 : 0.1);        // eaves: where the roof bears
  var TR = He - 0.42;       // transom height (conservatory only)
  var FW = us ? 0.056 : 0.065;   // frame face width
  var pitchDeg = (H.pitch && H.pitch[o.style]) || (style === 'leanto' ? 12 : 25);   // a house can lower a pitch to clear its windows
  var tanP = Math.tan(pitchDeg*Math.PI/180);
  var Rb = Rf + D*tanP;              // lean-to height at the house wall
  var Hr = Rf + (W/2)*tanP;          // ridge height (gable, Victorian)
  var Zr = D - W/2;                  // Victorian ridge end

  var FRAME = o.frame || '#F2F2EE';
  var darkFrame = lum(FRAME) < 0.35;
  var glaz = 'clear';

  function leftBrick(){ return o.walls === 'solidsides'; }
  function rightBrick(){ return o.walls === 'solidsides'; }

  /* ---------- defs ---------- */
  var defs = [];
  defs.push('<linearGradient id="'+uid+'gF" x1="0" y1="0" x2="0" y2="1">' +
    '<stop offset="0" stop-color="#F3F8FC" stop-opacity=".62"/>' +
    '<stop offset=".32" stop-color="#D3E0E8" stop-opacity=".30"/>' +
    '<stop offset=".66" stop-color="#3C4750" stop-opacity=".24"/>' +
    '<stop offset="1" stop-color="#2A333A" stop-opacity=".34"/></linearGradient>');
  defs.push('<linearGradient id="'+uid+'gB" x1="0" y1="0" x2="0" y2="1">' +
    '<stop offset="0" stop-color="#E8F0F5" stop-opacity=".30"/>' +
    '<stop offset="1" stop-color="#34404A" stop-opacity=".16"/></linearGradient>');
  var roofTop = glaz === 'solar' ? ['#9DBBD9', '#3F6C98'] : ['#EEF4F9', '#AFC2CF'];
  defs.push('<linearGradient id="'+uid+'gR" x1="0" y1="0" x2="1" y2="1">' +
    '<stop offset="0" stop-color="'+roofTop[0]+'" stop-opacity=".74"/>' +
    '<stop offset=".5" stop-color="'+mix(roofTop[0],roofTop[1],.5)+'" stop-opacity=".5"/>' +
    '<stop offset="1" stop-color="'+roofTop[1]+'" stop-opacity=".62"/></linearGradient>');
  defs.push('<linearGradient id="'+uid+'gRb" x1="0" y1="0" x2="0" y2="1">' +
    '<stop offset="0" stop-color="'+roofTop[0]+'" stop-opacity=".34"/>' +
    '<stop offset="1" stop-color="'+roofTop[1]+'" stop-opacity=".26"/></linearGradient>');
  defs.push('<filter id="'+uid+'blur" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="9"/></filter>');
  defs.push('<filter id="'+uid+'soft" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="3"/></filter>');
  defs.push('<filter id="'+uid+'grain" x="0" y="0" width="100%" height="100%">' +
    '<feTurbulence type="fractalNoise" baseFrequency="0.62" numOctaves="3" seed="11"/>' +
    '<feColorMatrix type="saturate" values="0"/>' +
    '<feComponentTransfer><feFuncR type="linear" slope="0.42" intercept="0.74"/><feFuncG type="linear" slope="0.42" intercept="0.74"/><feFuncB type="linear" slope="0.42" intercept="0.74"/><feFuncA type="linear" slope="0" intercept="1"/></feComponentTransfer>' +
    '<feComposite in2="SourceAlpha" operator="in" result="n"/>' +
    '<feBlend in="SourceGraphic" in2="n" mode="multiply"/></filter>');
  var clipN = 0;
  function clip(list3){ var id = uid+'c'+(clipN++); defs.push('<clipPath id="'+id+'"><polygon points="'+pen.pts(list3)+'"/></clipPath>'); return id; }

  /* ---------- colour helpers per face ---------- */
  function frameCol(k, inside){
    var kf = 0.72 + 0.28 * Math.max(0, (k - H.amb) / (1 - H.amb));
    if(k > 1) kf = k;
    var c = shade(FRAME, inside ? k : kf);
    return inside ? mix(c, '#B7C3CA', 0.3) : c;
  }
  function edgeCol(c){ return shade(c, darkFrame ? 0.72 : 0.8); }

  /* ---------- aluminum wall panels (knee walls and solid side walls) ----------
     Flat insulated panels in the frame colour, with a vertical joint every
     ~1.2m and a shadow line under the cill. Replaces WebWright's brickwork. */
  function brickwork(panel, s0, s1, t0, t1, k, clipPoly){
    var cid = clip(clipPoly || panel.rect(s0,t0,s1,t1));
    var face = frameCol(Math.min(1.05, k * 0.97), false);
    var g = ['<g clip-path="url(#'+cid+')">'];
    g.push('<polygon points="'+pen.pts(panel.rect(s0,t0,s1,t1))+'" fill="'+face+'"/>');
    var n = Math.max(1, Math.round((s1 - s0) / 1.2));
    for(var i = 1; i < n; i++){
      var s = s0 + (s1 - s0) * i / n;
      g.push('<polygon points="'+pen.pts(panel.rect(s - 0.006, t0, s + 0.006, t1))+'" fill="'+shade(face, 0.82)+'"/>');
    }
    g.push('<polygon points="'+pen.pts(panel.rect(s0, t1 - 0.03, s1, t1))+'" fill="'+shade(face, 0.86)+'"/>');
    g.push('<polygon points="'+pen.pts(panel.rect(s0, t0, s1, t0 + 0.04))+'" fill="'+shade(face, 0.8)+'"/>');
    g.push('</g>');
    pen.raw(g.join(''));
  }

  /* ---------- framing ---------- */
  function member(panel, s0,t0,s1,t1, col){
    pen.poly(panel.rect(s0,t0,s1,t1), 'fill="'+col+'" stroke="'+edgeCol(col)+'" stroke-width=".6" stroke-linejoin="round"');
  }
  function bays(len){ return Math.max(1, Math.round(len / (us ? 0.95 : 0.65))); }
  var QUAD = 6;   // US front wall: fixed lite, four door panels, fixed lite

  /* One run of glazed wall between t=bottom and t=top, with optional
     French doors spanning [d0,d1] down to the floor. */
  function glazedRun(panel, len, bottom, top, k, inside, doors){
    var fc = frameCol(k, inside);
    var nb = (us && doors) ? QUAD : bays(len), bw = len / nb;
    var glass = 'url(#'+uid+(inside ? 'gB' : 'gF')+')';
    pen.poly(panel.rect(0, bottom, len, top), 'fill="'+glass+'"');
    if(doors) pen.poly(panel.rect(doors[0], 0.03, doors[1], bottom), 'fill="'+glass+'"');
    if(!inside){
      /* soft sky reflections */
      var rr = rng(Math.round(len*1000) + Math.round(panel.O[0]*77));
      for(var q=0;q<2;q++){
        var sA = len*(0.12 + rr()*0.5), wA = len*(0.05 + rr()*0.07), sk = len*0.18;
        pen.poly(panel.poly([[sA, top],[sA+wA, top],[sA+wA-sk, bottom],[sA-sk, bottom]]).map(function(v){ return v; }), 'fill="#FFFFFF" opacity="'+(0.06+rr()*0.06).toFixed(2)+'"');
      }
    }
    /* outer frame */
    member(panel, 0, bottom, len, bottom + 0.07, fc);
    member(panel, 0, top - 0.09, len, top, fc);
    member(panel, 0, bottom, 0.06, top, fc);
    member(panel, len - 0.06, bottom, len, top, fc);
    for(var i=1;i<nb;i++){ var e = i*bw; member(panel, e - FW/2, doors && e > doors[0]+0.01 && e < doors[1]-0.01 ? 0.03 : bottom, e + FW/2, top, fc); }
    if(us){
      if(doors){
        /* quad door: four panels in their own sashes, pulls on the two that slide */
        member(panel, doors[0], 0, doors[1], 0.05, shade(fc, 0.85));
        var sw2 = 0.05;
        for(var jj=1; jj<QUAD-1; jj++){
          var a2 = jj*bw + FW/2, b2 = (jj+1)*bw - FW/2, t2 = top - 0.09;
          member(panel, a2, 0.05, b2, 0.05+sw2+0.02, fc); member(panel, a2, t2-sw2, b2, t2, fc);
          member(panel, a2, 0.05, a2+sw2, t2, fc); member(panel, b2-sw2, 0.05, b2, t2, fc);
        }
        if(!inside){
          var pc = darkFrame ? '#CFD2D2' : '#9FA3A6';
          member(panel, 2*bw + FW/2 + 0.07, 0.95, 2*bw + FW/2 + 0.095, 1.2, pc);
          member(panel, 4*bw - FW/2 - 0.095, 0.95, 4*bw - FW/2 - 0.07, 1.2, pc);
        }
      }
      return;
    }
    member(panel, 0, TR - 0.03, len, TR + 0.03, fc);
    /* opening sashes on two panes, for realism */
    for(var j=0;j<nb;j++){
      var a = j*bw, b = a + bw;
      var isDoor = doors && a >= doors[0]-0.01 && b <= doors[1]+0.01;
      if(isDoor) continue;
      if(nb >= 3 && (j === 1 || j === nb-2)){
        var sw = 0.035, ia = a + FW/2, ib = b - FW/2, ta = bottom + 0.07, tb = TR - 0.03;
        member(panel, ia, ta, ib, ta+sw, fc); member(panel, ia, tb-sw, ib, tb, fc);
        member(panel, ia, ta, ia+sw, tb, fc); member(panel, ib-sw, ta, ib, tb, fc);
      }
      if(glaz === 'georgian') georgian(panel, a + FW/2, b - FW/2, bottom + 0.07, TR - 0.03, TR + 0.03, top - 0.09, fc);
    }
    if(doors){
      var dm = (doors[0] + doors[1]) / 2, dsw = 0.085, dt = TR - 0.03;
      member(panel, doors[0], 0, doors[1], 0.05, shade(fc, 0.85));
      [[doors[0], dm], [dm, doors[1]]].forEach(function(leaf, li){
        var la = leaf[0] + (li === 0 ? FW/2 : 0), lb = leaf[1] - (li === 1 ? FW/2 : 0);
        member(panel, la, 0.05, lb, 0.05+dsw, fc);
        member(panel, la, dt-dsw, lb, dt, fc);
        member(panel, la, 0.05, la+dsw, dt, fc);
        member(panel, lb-dsw, 0.05, lb, dt, fc);
        if(glaz === 'georgian') georgian(panel, la+dsw, lb-dsw, 0.05+dsw, dt-dsw, TR + 0.03, top - 0.09, fc, true);
      });
      if(!inside){
        var hc = darkFrame ? '#CFD2D2' : '#B8BAB6';
        member(panel, dm - 0.075, 1.0, dm - 0.05, 1.16, hc);
        member(panel, dm + 0.05, 1.0, dm + 0.075, 1.16, hc);
      }
    }
    if(glaz === 'georgian' && doors){
      var da = doors[0], db = doors[1], hm = (da+db)/2;
      georgianTop(panel, da + FW/2, hm - FW/2, TR + 0.03, top - 0.09, fc);
      georgianTop(panel, hm + FW/2, db - FW/2, TR + 0.03, top - 0.09, fc);
    }
  }
  function georgian(panel, a, b, t0, t1, u0, u1, fc, doorLeaf){
    var gw = 0.022, gc = shade(fc, 1.02);
    var m = (a+b)/2;
    member(panel, m - gw/2, t0, m + gw/2, t1, gc);
    for(var r=1;r<3;r++){ var t = t0 + (t1-t0)*r/3; member(panel, a, t - gw/2, b, t + gw/2, gc); }
    if(!doorLeaf) georgianTop(panel, a, b, u0, u1, fc);
  }
  function georgianTop(panel, a, b, u0, u1, fc){
    var gw = 0.022, gc = shade(fc, 1.02);
    for(var v=1;v<3;v++){ var s = a + (b-a)*v/3; member(panel, s - gw/2, u0, s + gw/2, u1, gc); }
  }

  /* ---------- plan ---------- */
  var plan;
  if(style === 'victorian') plan = [[x0,0],[x0,D-CANT],[x0+CANT,D],[x1-CANT,D],[x1,D-CANT],[x1,0]];
  else plan = [[x0,0],[x0,D],[x1,D],[x1,0]];

  function roofUnderside(pt){   // roof underside height above a plan point on the wall line
    if(style === 'leanto') return Rf + (D - pt[1]) * tanP;
    return Rf;
  }

  var groups = [];

  /* walls */
  for(var i=0;i<plan.length-1;i++){
    (function(i){
      var A = plan[i], B = plan[i+1];
      var len = Math.hypot(B[0]-A[0], B[1]-A[1]);
      var panel = new Panel([A[0],0,A[1]], unit([B[0]-A[0], 0, B[1]-A[1]]), [0,1,0]);
      var kind = i === 0 ? 'left' : (i === plan.length-2 ? 'right' : ((style === 'victorian' && i !== 2) ? 'cant' : 'front'));
      var brick = (kind === 'left' && leftBrick()) || (kind === 'right' && rightBrick());
      var mid = panel.at(len/2, 1.2);
      groups.push({ kind: 'wall', n: panel.n, c: mid, draw: function(inside){
        var k = inside ? 0.86 : faceK(panel.n);
        var topS0 = roofUnderside(A), topS1 = roofUnderside(B);
        var raked = style === 'leanto' && (kind === 'left' || kind === 'right');
        var doors = null;
        if(kind === 'front'){
          if(style === 'victorian') doors = [0, len];
          else doors = [len/QUAD, len*(QUAD-1)/QUAD];
        }
        if(brick){
          var region = raked ? panel.poly([[0,0],[len,0],[len,topS1],[0,topS0]]) : panel.rect(0,0,len,Rf);
          brickwork(panel, 0, len, 0, raked ? Math.max(topS0,topS1) : Rf, k, region);
          if(!inside) pen.poly(panel.rect(0,0,len,0.06), 'fill="#000" opacity=".18"');
        } else {
          /* dwarf wall and cill */
          if(doors){
            if(doors[0] > 0.01) brickwork(panel, 0, doors[0], 0, hb, k);
            if(doors[1] < len-0.01) brickwork(panel, doors[1], len, 0, hb, k);
          } else brickwork(panel, 0, len, 0, hb, k);
          var cillC = frameCol(Math.min(1.1, k*1.05), inside);
          var cp = panel.off(0.045);
          var cillSeg = function(a,b){
            pen.poly(cp.rect(a - 0.03, hb, b + 0.03, hb + 0.05), 'fill="'+cillC+'" stroke="'+edgeCol(cillC)+'" stroke-width=".6"');
            pen.poly([panel.at(a-0.03, hb+0.05), panel.at(b+0.03, hb+0.05), cp.at(b+0.03, hb+0.05), cp.at(a-0.03, hb+0.05)], 'fill="'+shade(cillC,1.06)+'"');
          };
          if(doors){ if(doors[0] > 0.01) cillSeg(0, doors[0]); if(doors[1] < len-0.01) cillSeg(doors[1], len); }
          else cillSeg(0, len);
          glazedRun(panel, len, hb + 0.05, He, k, inside, doors);
          /* eaves band above the frames */
          var fc = frameCol(k, inside);
          if(raked){
            pen.poly(panel.poly([[0,He],[len,He],[len,topS1],[0,topS0]]), 'fill="url(#'+uid+(inside?'gB':'gF')+')"');
            var nb2 = bays(len);
            for(var q=1;q<nb2;q++){ var s = q*len/nb2, tt = topS0 + (topS1-topS0)*s/len; member(panel, s-FW/2, He, s+FW/2, tt, fc); }
            pen.poly(panel.poly([[0,topS0-0.08],[len,topS1-0.08],[len,topS1],[0,topS0]]), 'fill="'+fc+'" stroke="'+edgeCol(fc)+'" stroke-width=".6"');
            member(panel, 0, He, 0.06, topS0, fc); member(panel, len-0.06, He, len, topS1, fc);
          } else {
            member(panel, 0, He, len, Rf, shade(fc, 0.97));
          }
        }
        /* gutter along this eaves, where the style has one */
        var hasGutter = style === 'victorian' || (style === 'gable' && (kind === 'left' || kind === 'right')) || (style === 'leanto' && kind === 'front');
        if(hasGutter){
          var gc = inside ? frameCol(0.86, true) : shade(frameCol(faceK(panel.n), false), 0.95);
          var gp = panel.off(0.09);
          pen.poly(gp.rect(-0.06, Rf - 0.02, len + 0.06, Rf + 0.1), 'fill="'+gc+'" stroke="'+edgeCol(gc)+'" stroke-width=".7"');
          pen.poly([panel.at(-0.06, Rf-0.02), panel.at(len+0.06, Rf-0.02), gp.at(len+0.06, Rf-0.02), gp.at(-0.06, Rf-0.02)], 'fill="'+shade(gc,0.7)+'"');
          if(!inside) pen.poly(panel.rect(0, He - 0.05, len, Rf - 0.02), 'fill="#000" opacity=".12"');
        }
      }});
    })(i);
  }

  /* gable front infill (the glazed triangle) belongs with the front wall */
  if(style === 'gable'){
    var fp = new Panel([x0,0,D], [1,0,0], [0,1,0]);
    groups.push({ kind: 'wall', n: fp.n, c: fp.at(W/2, He + 0.3), draw: function(inside){
      var k = inside ? 0.86 : faceK(fp.n), fc = frameCol(k, inside);
      var apex = Hr - 0.05;
      pen.poly(fp.poly([[0,Rf],[W/2,apex],[W,Rf]]), 'fill="url(#'+uid+(inside?'gB':'gF')+')"');
      var nb = bays(W);
      for(var q=1;q<nb;q++){ var s = q*W/nb, tt = Rf + (apex-Rf)*(1 - Math.abs(s - W/2)/(W/2)); member(fp, s-FW/2, Rf, s+FW/2, tt, fc); }
      var bw = 0.09;
      pen.poly(fp.poly([[-0.1,Rf-0.02],[W/2,apex+0.02],[W/2,apex+0.02+bw*1.3],[-0.14,Rf-0.02+bw*0.8]]), 'fill="'+fc+'" stroke="'+edgeCol(fc)+'" stroke-width=".6"');
      pen.poly(fp.poly([[W+0.1,Rf-0.02],[W/2,apex+0.02],[W/2,apex+0.02+bw*1.3],[W+0.14,Rf-0.02+bw*0.8]]), 'fill="'+fc+'" stroke="'+edgeCol(fc)+'" stroke-width=".6"');
    }});
  }

  /* roof planes */
  function roofPlane(poly3, bars, extra){
    var n = unit(cross(sub(poly3[1], poly3[0]), sub(poly3[2], poly3[0])));
    if(n[1] < 0) n = mul(n, -1);
    groups.push({ kind: 'roof', n: n, c: centroid(poly3), draw: function(inside){
      var k = inside ? 0.86 : faceK(n);
      var bc = frameCol(Math.min(1.08, k), inside);
      if(panelRoof){
        /* insulated panel roof: opaque, frame coloured, standing seams down the slope */
        var roofC = us ? '#ECEAE3' : FRAME;
        var face = inside ? shade(roofC, 0.62) : shade(roofC, Math.min(1.04, 0.78 + 0.26 * k));
        pen.poly(poly3, 'fill="'+face+'" stroke="'+edgeCol(face)+'" stroke-width=".6"');
        bars.forEach(function(b){
          var lift = mul(n, 0.01);
          pen.bar(add(b[0],lift), add(b[1],lift), 0.025, n, shade(face, inside ? 0.9 : 1.06), inside ? null : shade(face, 0.85));
        });
        if(extra) extra(inside, k);
        return;
      }
      pen.poly(poly3, 'fill="url(#'+uid+(inside?'gRb':'gR')+')"');
      bars.forEach(function(b){
        var lift = mul(n, 0.02);
        pen.bar(add(b[0],lift), add(b[1],lift), (b[2]||0.06) * (inside ? 0.8 : 1), n, bc, inside ? null : edgeCol(bc), inside ? 'opacity=".42"' : '');
      });
      if(extra) extra(inside, k);
    }});
  }
  function spaced(a, b, step){ var n = Math.max(1, Math.round((b-a)/step)), out=[]; for(var i=0;i<=n;i++) out.push(a + (b-a)*i/n); return out; }

  var tops = [];   // ridge, cresting, finials: drawn last
  var flashing = [];

  if(style === 'leanto'){
    var bars = spaced(x0, x1, panelRoof ? 0.31 : 0.62).map(function(X, i, arr){ return [[X, Rb, 0], [X, Rf, D + 0.05], (i===0||i===arr.length-1) ? 0.09 : 0.06]; });
    roofPlane([[x0,Rf,D+0.05],[x1,Rf,D+0.05],[x1,Rb,0],[x0,Rb,0]], bars);
    flashing.push([[x0-0.06,Rb-0.01,0.01],[x1+0.06,Rb-0.01,0.01],[x1+0.06,Rb+0.07,0.01],[x0-0.06,Rb+0.07,0.01]]);
  } else if(style === 'gable'){
    var zs = spaced(0, D, panelRoof ? 0.3 : 0.6);
    roofPlane([[x0,Rf,0],[x0,Rf,D],[xc,Hr,D],[xc,Hr,0]], zs.slice(1).map(function(Z,i,arr){ return [[xc,Hr,Z],[x0,Rf,Z], (i===arr.length-1) ? 0.1 : 0.06]; }));
    roofPlane([[xc,Hr,0],[xc,Hr,D],[x1,Rf,D],[x1,Rf,0]], zs.slice(1).map(function(Z,i,arr){ return [[xc,Hr,Z],[x1,Rf,Z], (i===arr.length-1) ? 0.1 : 0.06]; }));
    tops.push(function(){ ridge([xc,Hr,0],[xc,Hr,D+0.04]); finial([xc,Hr,D+0.04]); });
    flashing.push([[x0-0.02,Rf-0.01,0.01],[xc,Hr-0.01,0.01],[xc,Hr+0.08,0.01],[x0-0.05,Rf+0.06,0.01]]);
    flashing.push([[x1+0.02,Rf-0.01,0.01],[xc,Hr-0.01,0.01],[xc,Hr+0.08,0.01],[x1+0.05,Rf+0.06,0.01]]);
  } else {
    var R = [xc, Hr, Zr];
    var LB = [x0, Rf, D-CANT], LF = [x0+CANT, Rf, D], RF = [x1-CANT, Rf, D], RB = [x1, Rf, D-CANT];
    function sideBars(xe){
      var out = [];
      spaced(0, D-CANT, panelRoof ? 0.3 : 0.6).slice(1).forEach(function(Z){
        var from;
        if(Z <= Zr) from = [xc, Hr, Z];
        else { var t = (Z - Zr)/((D-CANT) - Zr); from = [xc + t*(xe - xc), Hr + t*(Rf - Hr), Z]; }
        if(Math.abs(from[0]-xe) > 0.05) out.push([from, [xe, Rf, Z], 0.06]);
      });
      return out;
    }
    roofPlane([[x0,Rf,0],[xc,Hr,0],R,LB], sideBars(x0));
    roofPlane([R,[xc,Hr,0],[x1,Rf,0],RB], sideBars(x1));
    roofPlane([LB,R,LF], [[R, lerp3(LB,LF,0.5), 0.06]]);
    roofPlane([LF,R,RF], [[R, lerp3(LF,RF,0.5), 0.06]]);
    roofPlane([RF,R,RB], [[R, lerp3(RF,RB,0.5), 0.06]]);
    tops.push(function(){
      [LB, LF, RF, RB].forEach(function(p){ hip(R, p); });
      ridge([xc,Hr,0], R); finial(R);
    });
    flashing.push([[x0-0.02,Rf-0.01,0.01],[xc,Hr-0.01,0.01],[xc,Hr+0.08,0.01],[x0-0.05,Rf+0.06,0.01]]);
    flashing.push([[x1+0.02,Rf-0.01,0.01],[xc,Hr-0.01,0.01],[xc,Hr+0.08,0.01],[x1+0.05,Rf+0.06,0.01]]);
  }

  function ridge(a, b){
    var rc = shade(FRAME, 1.0);
    if(us){   /* plain ridge cap */
      var lift = panelRoof ? [0,0.08,0] : [0,0,0];
      pen.line(add(a,lift), add(b,lift), 0.17, edgeCol(rc), 'stroke-linecap="round"');
      pen.line(add(a,lift), add(b,lift), 0.15, rc, 'stroke-linecap="round"');
      return;
    }
    pen.line(a, b, 0.125, edgeCol(rc), 'stroke-linecap="round"');
    pen.line(a, b, 0.11, rc, 'stroke-linecap="round"');
    pen.line(add(a,[0,0.035,0]), add(b,[0,0.035,0]), 0.03, shade(rc,1.08), 'stroke-linecap="round"');
    var n = Math.max(2, Math.round(Math.hypot(b[0]-a[0], b[2]-a[2]) / 0.22));
    for(var i=1;i<n;i++){
      var p = lerp3(a, b, i/n); p = add(p, [0,0.05,0]);
      pen.line(p, add(p,[0,0.07,0]), 0.014, rc);
      pen.line(add(p,[0,0.07,0]), add(p,[0,0.09,0]), 0.026, rc, 'stroke-linecap="round"');
    }
  }
  function hip(a, b){
    var rc = shade(FRAME, 0.98);
    pen.line(a, b, 0.12, edgeCol(rc), 'stroke-linecap="round"');
    pen.line(a, b, 0.1, rc, 'stroke-linecap="round"');
  }
  function finial(p){
    if(us) return;
    var rc = shade(FRAME, 1.0);
    pen.line(add(p,[0,0.05,0]), add(p,[0,0.34,0]), 0.045, edgeCol(rc));
    pen.line(add(p,[0,0.05,0]), add(p,[0,0.34,0]), 0.035, rc);
    pen.line(add(p,[0,0.36,0]), add(p,[0,0.44,0]), 0.07, rc, 'stroke-linecap="round"');
    pen.line(add(p,[0,0.44,0]), add(p,[0,0.56,0]), 0.018, rc, 'stroke-linecap="round"');
  }

  /* ---------- compose ---------- */
  var camPos = cam.pos;
  groups.forEach(function(g){ g.back = dot(g.n, sub(camPos, g.c)) < 0; g.depth = cam.p(g.c)[2]; });
  var backs = groups.filter(function(g){ return g.back; }).sort(function(a,b){ return b.depth - a.depth; });
  var fronts = groups.filter(function(g){ return !g.back; }).sort(function(a,b){ return b.depth - a.depth; });

  /* contact shadow and a sun shadow thrown back-left, clipped to the garden side of the wall */
  var foot = plan.map(function(p){ return [p[0], 0, p[1]]; });
  var sh = [];
  foot.forEach(function(p){ sh.push([p[0], p[2]]); });
  var ky = Rf / sun[1];
  foot.forEach(function(p){ sh.push([p[0] - sun[0]*ky, p[2] - sun[2]*ky]); });
  var hull = convexHull(sh).map(function(q){ return [q[0], 0, q[1]]; });
  hull = clipZ(hull, 0.02);
  pen.raw('<g filter="url(#'+uid+'blur)" opacity=".30">');
  if(hull.length > 2) pen.poly(hull, 'fill="#1E1A14"');
  pen.raw('</g>');
  pen.raw('<g filter="url(#'+uid+'soft)" opacity=".45">');
  pen.poly(foot.map(function(p){ return p; }).concat([]), 'fill="none" stroke="#141210" stroke-width="7"');
  pen.raw('</g>');

  /* the interior: house wall and floor under the new roof read a touch darker */
  var wallProfile;
  if(style === 'leanto') wallProfile = [[x0,0,0.005],[x1,0,0.005],[x1,Rb,0.005],[x0,Rb,0.005]];
  else wallProfile = [[x0,0,0.005],[x1,0,0.005],[x1,Rf,0.005],[xc,Hr,0.005],[x0,Rf,0.005]];
  pen.poly(wallProfile, 'fill="#171310" opacity=".26"');
  pen.poly(foot, 'fill="#171310" opacity=".16"');

  /* lead flashing sits on the house wall, so anything of it we see is seen
     past or through the roof: draw it before the roof glass */
  flashing.forEach(function(f){ pen.poly(f, 'fill="#5F6366" opacity=".8"'); });
  backs.forEach(function(g){ g.draw(true); });
  fronts.filter(function(g){ return g.kind === 'roof'; }).forEach(function(g){ g.draw(false); });
  fronts.filter(function(g){ return g.kind !== 'roof'; }).forEach(function(g){ g.draw(false); });
  tops.forEach(function(fn){ fn(); });

  /* single-storey homes: the house's own gutter, soffit and roof overhang
     cover the back of the room (a roof tie-in), so redraw that part of the
     photo on top. Same numbers as render/houses_us.json "eave". */
  if(H.eave){
    var e = H.eave, ez = e.z, ex0 = e.x0, ex1 = e.x1, rise = Math.tan(e.pitch*Math.PI/180);
    var polys = [
      [[ex0,e.gb,ez],[ex1,e.gb,ez],[ex1,e.gt,ez],[ex0,e.gt,ez]],
      [[ex0,e.soffit,0],[ex1,e.soffit,0],[ex1,e.soffit,ez],[ex0,e.soffit,ez]],
      [[ex0,e.gt,ez],[ex1,e.gt,ez],[ex1,e.gt+ez*rise,0],[ex0,e.gt+ez*rise,0]]   // only the overhang: no depth test here, so stop at the wall
    ];
    var cid = uid+'eave';
    defs.push('<clipPath id="'+cid+'">' + polys.map(function(q){ return '<polygon points="'+pen.pts(q)+'"/>'; }).join('') + '</clipPath>');
    pen.raw('<image href="'+H.img+'" x="0" y="0" width="'+H.W+'" height="'+H.H+'" clip-path="url(#'+cid+')"/>');
  }

  var v = H.view;
  svg.setAttribute('viewBox', v.join(' '));
  svg.setAttribute('preserveAspectRatio', 'xMidYMid slice');
  svg.innerHTML = '<defs>' + defs.join('') + '</defs>' +
    '<image href="' + H.img + '" x="0" y="0" width="' + H.W + '" height="' + H.H + '"/>' +
    pen.o.join('');
}

function convexHull(pts){
  pts = pts.slice().sort(function(a,b){ return a[0]-b[0] || a[1]-b[1]; });
  function cr(o,a,b){ return (a[0]-o[0])*(b[1]-o[1]) - (a[1]-o[1])*(b[0]-o[0]); }
  var lo=[], up=[];
  pts.forEach(function(p){ while(lo.length>=2 && cr(lo[lo.length-2], lo[lo.length-1], p) <= 0) lo.pop(); lo.push(p); });
  for(var i=pts.length-1;i>=0;i--){ var p=pts[i]; while(up.length>=2 && cr(up[up.length-2], up[up.length-1], p) <= 0) up.pop(); up.push(p); }
  up.pop(); lo.pop(); return lo.concat(up);
}
function clipZ(poly, zmin){
  var out = [];
  for(var i=0;i<poly.length;i++){
    var a = poly[i], b = poly[(i+1)%poly.length];
    var ain = a[2] >= zmin, bin = b[2] >= zmin;
    if(ain) out.push(a);
    if(ain !== bin){ var t = (zmin - a[2])/(b[2]-a[2]); out.push(lerp3(a,b,t)); }
  }
  return out;
}

export { HOUSES, render };
