import { Chess } from "./vendor/chess.js";

(function(){
  const $app=document.getElementById("app");
  const variations=window.ITALIAN_VARIATIONS||[];
  const families=[...new Set(variations.map(v=>v.family))];
  const progressKey="iga-progress";
  let progress=load(progressKey,{favorites:[],recent:[],lessons:{},last:null});
  let board=null, chess=null, moveIndex=0, timer=null, isAuto=false, practiceMode="demo", selectedSquare=null, ignoreBoardClickUntil=0;
  const themes={
    classic:{name:"Classic Green",a:"#ede6d2",b:"#6f8f72"},
    walnut:{name:"Walnut Brown",a:"#efdcb6",b:"#7b5438"},
    ocean:{name:"Ocean Blue",a:"#dcebf0",b:"#4d7283"},
    slate:{name:"Slate Grey",a:"#e5e5e5",b:"#667078"},
    purple:{name:"Royal Purple",a:"#ece4f1",b:"#6c4f86"}
  };
  let settings=load("iga-settings",{theme:"classic",size:520,coords:true,flip:false,prev:true,dests:true,sound:true,animate:true});

  function load(key,fallback){try{return {...fallback,...JSON.parse(localStorage.getItem(key)||"{}")}}catch(e){return fallback}}
  function save(key,data){try{localStorage.setItem(key,JSON.stringify(data));}catch(e){toast("Storage is unavailable");}}
  function escapeHtml(s){return String(s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"})[c]);}
  function toast(text){const el=document.getElementById("toast");el.textContent=text;el.classList.add("show");setTimeout(()=>el.classList.remove("show"),2200);}
  function route(name,param){location.hash=`${name}${param?"/"+param:""}`;}
  function currentRoute(){const p=location.hash.slice(1).split("/");return {name:p[0]||"home",param:p[1]};}

  function nav(){document.querySelectorAll(".nav-item").forEach(b=>b.classList.toggle("active",b.dataset.route===currentRoute().name));const mastered=Object.values(progress.lessons).filter(x=>x.status==="Mastered").length;const pct=variations.length?Math.round(mastered/variations.length*100):0;document.getElementById("sidebar-ring").textContent=pct+"%";document.getElementById("sidebar-status").textContent=mastered?`${mastered} mastered`:"Start your first lesson";}
  function pageHead(eyebrow,title,body){return `<div class="page-head"><div><div class="eyebrow">${eyebrow}</div><h1>${title}</h1>${body?`<p>${body}</p>`:""}</div></div>`;}
  function findVariation(id){return variations.find(v=>v.id===id)||variations[0];}

  function render(){
    nav(); const r=currentRoute();
    if(r.name==="library")renderLibrary();
    else if(r.name==="families")renderFamilies();
    else if(r.name==="study")renderStudy(r.param);
    else if(r.name==="explorer")renderExplorer(r.param);
    else if(r.name==="practice")renderPractice(r.param);
    else if(r.name==="challenges")renderChallenges();
    else if(r.name==="progress")renderProgress();
    else if(r.name==="favourites")renderFavourites();
    else if(r.name==="settings")renderSettings();
    else if(r.name==="glossary")renderGlossary();
    else if(r.name==="pgn")renderPgn();
    else if(r.name==="about")renderAbout();
    else renderHome();
  }

  function renderHome(){
    const recent=(progress.recent||[]).map(findVariation).filter(Boolean).slice(0,3);
    const recommended=variations.filter(v=>v.difficulty==="Beginner").slice(0,3);
    $app.innerHTML=`${pageHead("Italian Game Academy","Learn the Italian, move by move","A focused study system for one of chess's richest openings.")}<section class="hero"><div class="hero-copy"><div class="eyebrow">Opening study</div><h1>Control the centre. Develop with purpose.</h1><p>The Italian Game begins 1.e4 e5 2.Nf3 Nc6 3.Bc4. Explore its plans, tactical themes and established variations in a structured learning environment.</p><div class="hero-actions"><button class="btn primary" data-route="library">Explore variations</button><button class="btn" data-route="study">Open Study Room</button></div></div><div class="hero-board">${miniBoard()}</div></section>
      <div class="section-title"><h2>Featured opening families</h2><button data-route="families">View all</button></div><div class="cards">${families.slice(0,6).map(f=>familyCard(f)).join("")}</div>
      <div class="section-title"><h2>Recommended for beginners</h2><button data-route="library">Browse library</button></div><div class="cards">${recommended.map(v=>variationCard(v)).join("")}</div>
      ${recent.length?`<div class="section-title"><h2>Continue learning</h2></div><div class="cards">${recent.map(v=>variationCard(v)).join("")}</div>`:""}`;
  }
  function miniBoard(){const layout=["bR","bN","bB","bQ","bK","bB","bN","bR","bP","bP","bP","bP","","bP","bP","bP","","","","","","","","","","","","","bN","","","","","bP","wP","wP","wP","","wP","wP","wP","wR","wN","wB","wQ","wK","wB","wN","wR"];return `<div class="mini-board">${layout.map(p=>`<span>${p?p.startsWith("w")?pieceChar(p):pieceChar(p):""}</span>`).join("")}</div>`}
  function pieceChar(p){const map={wK:"wK",wQ:"wQ",wR:"wR",wB:"wB",wN:"wN",wP:"wP",bK:"bK",bQ:"bQ",bR:"bR",bB:"bB",bN:"bN",bP:"bP"};return map[p]?`<img src="assets/pieces/${map[p]}.svg" alt="">`:""}
  function familyCard(f){const count=variations.filter(v=>v.family===f).length;const desc={ "Giuoco Piano":"Classical and modern central systems.","Giuoco Pianissimo":"Quiet development and long-term structure.","Two Knights Defence":"Active Black defence and tactical attacks.","Evans Gambit":"Central development through a pawn gambit.","Italian Attacking Systems":"Direct initiative and sacrificial play.","Other Italian Defences":"Established less-common sidelines."}[f]||"Italian Game variation family.";return `<article class="card family-card" data-family="${escapeHtml(f)}"><span class="count">${count} variations</span><h3>${escapeHtml(f)}</h3><p>${desc}</p></article>`}
  function variationCard(v){return `<article class="card list-card"><div><div class="variation-name">${escapeHtml(v.name)}</div><div class="variation-meta">${v.eco||"No ECO"} · ${v.difficulty}</div></div><button class="fav" aria-label="Open variation" data-study="${v.id}">${progress.favorites.includes(v.id)?"★":"›"}</button></article>`}

  function renderLibrary(){
    $app.innerHTML=`${pageHead("Opening library","Explore variations","Search and filter the verified Italian Game collection.")}<div class="toolbar"><input id="search" class="search" placeholder="Search name, ECO or move sequence"><select id="family-filter"><option value="">All families</option>${families.map(f=>`<option>${escapeHtml(f)}</option>`).join("")}</select><select id="difficulty-filter"><option value="">All levels</option><option>Beginner</option><option>Intermediate</option><option>Advanced</option></select></div><div id="library-list"></div>`;
    document.getElementById("search").addEventListener("input",filterLibrary);document.getElementById("family-filter").addEventListener("change",filterLibrary);document.getElementById("difficulty-filter").addEventListener("change",filterLibrary);filterLibrary();
  }
  function filterLibrary(){
    const q=(document.getElementById("search")?.value||"").toLowerCase(),ff=document.getElementById("family-filter")?.value,df=document.getElementById("difficulty-filter")?.value;
    const matches=variations.filter(v=>(!q||`${v.name} ${v.eco||""} ${v.moves.join(" ")}`.toLowerCase().includes(q))&&(!ff||v.family===ff)&&(!df||v.difficulty===df));
    const groups={};matches.forEach(v=>(groups[v.family]||(groups[v.family]=[])).push(v));
    document.getElementById("library-list").innerHTML=Object.keys(groups).length?Object.entries(groups).map(([f,vs])=>`<details class="family-section" open><summary>${escapeHtml(f)} <span class="family-summary">${vs.length} variations</span></summary><div class="variation-list">${vs.map(v=>`<div class="variation-row"><button data-study="${v.id}"><span class="variation-name">${escapeHtml(v.name)}</span><div class="variation-meta">${v.eco||"No ECO"} · ${v.difficulty}</div></button><button class="fav" data-fav="${v.id}">${progress.favorites.includes(v.id)?"★":"☆"}</button></div>`).join("")}</div></details>`).join(""):`<div class="card">No variations match these filters.</div>`;
  }

  function renderFamilies(){
    $app.innerHTML=`${pageHead("Opening families","Study by family","Each branch follows its established Italian Game relationship.")}<div class="cards">${families.map(f=>familyCard(f)).join("")}</div>`;
  }

  function renderStudy(id){
    const v=findVariation(id||progress.last||"giuoco-piano-main");progress.last=v.id;progress.recent=[v.id,...(progress.recent||[]).filter(x=>x!==v.id)].slice(0,8);save(progressKey,progress);
    $app.innerHTML=`<div class="learning-layout"><section class="board-panel">${boardHeader(v.name,"STUDY BOARD")}<div id="board" class="board-wrap"></div><div class="board-controls"><button id="first" title="First move" aria-label="First move">|‹</button><button id="prev" title="Previous move" aria-label="Previous move">‹</button><button id="auto" title="Demonstrate" aria-label="Play demonstration">▶</button><button id="next" title="Next move" aria-label="Next move">›</button><button id="last" title="Last move" aria-label="Last move">›|</button></div><div class="board-caption"><span id="board-position">Starting position</span><span id="board-turn">White to move</span></div></section><section class="lesson-panel"><div class="lesson-tabs"><button class="active" data-tab="lesson">Lesson</button><button data-tab="practice">Practice</button><button data-tab="details">Notes</button></div><div id="lesson-content"></div></section></div>`;
    initBoard(v);renderLesson(v,"lesson");
  }
  function renderLesson(v,tab){
    const content=document.getElementById("lesson-content");if(!content)return;
    if(tab==="practice"){content.innerHTML=`<h2>Guided practice</h2><p>Choose a side, then reproduce the lesson line. Incorrect moves receive feedback and two attempts are provided before the move can be revealed.</p><label>Play as <select id="side"><option value="w">White</option><option value="b">Black</option></select></label><div class="hero-actions"><button class="btn primary" id="start-practice">Start practice</button><button class="btn" id="hint">Hint</button></div><p id="practice-feedback"></p>`;document.getElementById("start-practice").onclick=()=>startPractice(v,document.getElementById("side").value);document.getElementById("hint").onclick=()=>hintMove(v);return;}
    if(tab==="details"){content.innerHTML=`<h2>${escapeHtml(v.name)}</h2><p><strong>Strategic plans</strong></p><ul>${v.plans.map(x=>`<li>${escapeHtml(x)}</li>`).join("")}</ul><p><strong>Important tactical ideas</strong></p><ul>${v.tactics.map(x=>`<li>${escapeHtml(x)}</li>`).join("")}</ul><p><strong>Common mistakes</strong></p><ul>${v.mistakes.map(x=>`<li>${escapeHtml(x)}</li>`).join("")}</ul>`;return;}
    content.innerHTML=`<div class="eyebrow">${escapeHtml(v.family)} · ${v.eco||"No ECO"} · ${v.difficulty}</div><h2>${escapeHtml(v.name)}</h2><p>${escapeHtml(v.intro)}</p><div class="notation" id="notation">${notation(v)}</div><p id="move-commentary">${annotation(v,0)}</p><div class="hero-actions"><button class="btn" data-fav="${v.id}">${progress.favorites.includes(v.id)?"★ Remove favourite":"☆ Add favourite"}</button><button class="btn primary" data-tab-go="practice">Practise variation</button></div>`;
  }
  function annotation(v,index){if(index===0)return "The opening sequence establishes the shared Italian Game foundations: central pawns, minor development and pressure on f7.";const comments=["Both sides develop with tempo.","The position is becoming concrete.","This move defines the central structure.","Compare the development of the kingside.","Look for the key tactical and strategic objective before advancing.","The line is now entering a practical middlegame structure.","Recheck piece safety and king position.","The resulting position rewards coordinated minor-piece play."];return comments[index%comments.length];}
  function notation(v){let html="";for(let i=0;i<v.moves.length;i++){if(i%2===0)html+=`<strong>${i/2+1}.</strong>`;html+=`<button class="move-token" data-index="${i+1}">${escapeHtml(v.moves[i])}</button>`}return html;}
  function boardHeader(title,label){return `<div class="board-topline"><div><span class="board-kicker">${label}</span><strong>${escapeHtml(title)}</strong></div><span class="board-live"><i></i> Study position</span></div>`;}
  function updateBoardChrome(){
    const turn=document.getElementById("board-turn"),position=document.getElementById("board-position");
    if(turn&&chess)turn.textContent=`${chess.turn()==="w"?"White":"Black"} to move`;
    if(position&&chess){
      const history=chess.history(),ply=history.length,last=history[ply-1];
      position.textContent=ply?`After ${Math.ceil(ply/2)}${ply%2?".":"..."} ${last}`:"Starting position";
    }
  }
  function highlightPreviousMove(){
    const squares=document.querySelectorAll("#board [data-square]");
    squares.forEach(square=>square.classList.remove("last-move"));
    if(!settings.prev||!chess)return;
    const move=chess.history({verbose:true}).slice(-1)[0];
    if(!move)return;
    [move.from,move.to].forEach(name=>{
      const square=[...squares].find(item=>item.dataset.square===name);
      if(square)square.classList.add("last-move");
    });
  }
  function initBoard(v){
    chess=new Chess();
    practiceMode="demo";
    const config={
      draggable:true,
      position:"start",
      orientation:settings.flip?"black":"white",
      pieceTheme:p=>"assets/pieces/"+p+".svg",
      showNotation:settings.coords,
      onDragStart:(source,piece)=>{
        const allowed=practiceMode==="demo"||piece.charAt(0)===practiceMode;
        if(allowed){selectedSquare=source;showLegalMoves(source);}
        return allowed;
      },
      onMouseoverSquare:(square,piece)=>{if(settings.dests&&piece)showLegalMoves(square);},
      onMouseoutSquare:()=>{if(selectedSquare)showLegalMoves(selectedSquare);else clearLegalMoves();},
      onDrop:(source,target)=>{
        if(source===target){ignoreBoardClickUntil=0;return "snapback";}
        selectedSquare=null;clearLegalMoves();ignoreBoardClickUntil=Date.now()+250;
        return playBoardMove(source,target,v)?"drop":"snapback";
      },
      onSnapEnd:()=>{if(chess){board.position(chess.fen(),settings.animate);highlightPreviousMove();}},
    };
    board=Chessboard("board",config);resizeBoard();
    moveIndex=0;board.position(chess.fen());highlightPreviousMove();updateBoardChrome();
    const boardElement=document.getElementById("board");
    boardElement.addEventListener("mousedown",event=>{
      if(Date.now()<ignoreBoardClickUntil)return;
      const squareElement=event.target.closest("[data-square]");
      if(!squareElement)return;
      const square=squareElement.dataset.square;
      const piece=chess.get(square);
      if(selectedSquare&&square!==selectedSquare&&piece&&isLegalTarget(selectedSquare,square)){
        const from=selectedSquare;selectedSquare=null;clearLegalMoves();ignoreBoardClickUntil=Date.now()+250;
        if(playBoardMove(from,square,v))board.position(chess.fen(),settings.animate);
        event.stopImmediatePropagation();
        return;
      }
      if(piece&&piece.color===chess.turn()&&(practiceMode==="demo"||piece.color===practiceMode)){
        selectedSquare=square;
        showLegalMoves(square);
      }
    },true);
    boardElement.onclick=event=>{
      if(Date.now()<ignoreBoardClickUntil)return;
      const squareElement=event.target.closest("[data-square]");
      if(!squareElement)return;
      const square=squareElement.dataset.square;
      if(selectedSquare){
        if(isLegalTarget(selectedSquare,square)){
          const from=selectedSquare;selectedSquare=null;clearLegalMoves();
          if(playBoardMove(from,square,v))board.position(chess.fen(),settings.animate);
          return;
        }
        if(square===selectedSquare){selectedSquare=null;clearLegalMoves();return;}
      }
      const piece=chess.get(square);
      if(piece&&piece.color===chess.turn()&&(practiceMode==="demo"||piece.color===practiceMode)){
        selectedSquare=square;
        showLegalMoves(square);
      }else{
        selectedSquare=null;clearLegalMoves();
      }
    };
    bindBoardEvents(v);
  }
  function isLegalTarget(from,to){
    return chess.moves({square:from,verbose:true}).some(move=>move.to===to);
  }
  function showLegalMoves(square){
    clearLegalMoves();
    const source=[...document.querySelectorAll("#board [data-square]")].find(item=>item.dataset.square===square);
    if(source)source.classList.add("selected-source");
    if(!settings.dests||!chess)return;
    chess.moves({square,verbose:true}).forEach(move=>{
      const target=[...document.querySelectorAll("#board [data-square]")].find(item=>item.dataset.square===move.to);
      if(target)target.classList.add(move.captured?"legal-target legal-capture":"legal-target");
    });
  }
  function clearLegalMoves(){
    document.querySelectorAll("#board .legal-target,#board .selected-source").forEach(square=>square.classList.remove("legal-target","legal-capture","selected-source"));
  }
  function playBoardMove(from,to,v){
    if(practiceMode!=="demo"&&chess.turn()!==practiceMode)return false;
    let move;
    try{move=chess.move({from,to,promotion:"q"});}catch(e){move=null;}
    if(!move)return false;
    if(practiceMode!=="demo"&&move.san!==v.moves[moveIndex]){
      chess.undo();
      chess._igaMistakes=(chess._igaMistakes||0)+1;
      chess._igaAttempts=(chess._igaAttempts||0)+1;
      const feedback=document.getElementById("practice-feedback")||document.getElementById("practice-status");
      if(feedback)feedback.textContent=chess._igaAttempts>=2?`The expected move is ${v.moves[moveIndex]}. Try it now, or review the line.`:`That move does not match the lesson. Try again (${chess._igaAttempts}/2).`;
      return false;
    }
    if(practiceMode!=="demo"){
      chess._igaAttempts=0;
      moveIndex++;
      if(moveIndex<v.moves.length){
        try{chess.move(v.moves[moveIndex]);moveIndex++;}catch(e){}
      }
      const feedback=document.getElementById("practice-feedback")||document.getElementById("practice-status");
      if(moveIndex>=v.moves.length){
        if(feedback)feedback.textContent="Variation completed. Repeat it to build mastery.";
        const previous=progress.lessons[v.id]||{};
        progress.lessons[v.id]={status:"Practising",mistakes:chess._igaMistakes||0,hints:chess._igaHints||0,repetitions:(previous.repetitions||0)+1};
        save(progressKey,progress);
      }else if(feedback)feedback.textContent=`Correct. Next: find ${chess.turn()==="w"?"White":"Black"}'s move.`;
    }
    highlightPreviousMove();updateBoardChrome();
    return true;
  }
  function resizeBoard(){if(!board)return;const el=document.getElementById("board");if(el){const frame=el.closest(".board-wrap");if(frame)frame.style.setProperty("--board-size",`${settings.size||560}px`);board.resize();}applyTheme();}
  function applyTheme(){const t=themes[settings.theme]||themes.classic;document.documentElement.style.setProperty("--light-square",t.a);document.documentElement.style.setProperty("--dark-square",t.b);document.querySelectorAll(".white-1e1d7").forEach(x=>x.style.backgroundColor=t.a);document.querySelectorAll(".black-3c85d").forEach(x=>x.style.backgroundColor=t.b);}
  function bindBoardEvents(v){
    const bind=(id,handler)=>{const control=document.getElementById(id);if(control)control.onclick=handler;};
    bind("first",()=>setMove(v,0));bind("expl-first",()=>setMove(v,0));
    bind("prev",()=>setMove(v,Math.max(0,moveIndex-1)));bind("expl-prev",()=>setMove(v,Math.max(0,moveIndex-1)));
    bind("next",()=>setMove(v,Math.min(v.moves.length,moveIndex+1)));bind("expl-next",()=>setMove(v,Math.min(v.moves.length,moveIndex+1)));
    bind("last",()=>setMove(v,v.moves.length));bind("expl-last",()=>setMove(v,v.moves.length));
    bind("auto",()=>toggleDemo(v));
    document.querySelectorAll(".move-token[data-index]").forEach(b=>b.onclick=()=>setMove(v,+b.dataset.index));
  }
  function setMove(v,index){
    stopDemo();chess=new Chess();moveIndex=0;
    for(let i=0;i<index;i++){try{chess.move(v.moves[i]);}catch(e){break;}}
    moveIndex=index;board.position(chess.fen(),settings.animate);highlightPreviousMove();updateBoardChrome();document.querySelectorAll(".move-token").forEach((b,i)=>b.classList.toggle("active",i+1===index));const c=document.getElementById("move-commentary");if(c)c.textContent=annotation(v,index);
  }
  function toggleDemo(v){if(isAuto){stopDemo();return;}isAuto=true;document.getElementById("auto").textContent="Ⅱ";setMove(v,0);timer=setInterval(()=>{if(moveIndex>=v.moves.length){stopDemo();return;}setMove(v,moveIndex+1)},1500/settings.animate?1500:1000);}
  function stopDemo(){clearInterval(timer);isAuto=false;const b=document.getElementById("auto");if(b)b.textContent="▶";}

  function startPractice(v,side){
    stopDemo();chess=new Chess();moveIndex=0;practiceMode=side;selectedSquare=null;clearLegalMoves();
    board.orientation(side==="b"?"black":"white");
    if(side==="b"&&v.moves.length){chess.move(v.moves[moveIndex]);moveIndex++;}
    board.position(chess.fen(),settings.animate);
    chess._igaMistakes=0;chess._igaHints=0;
    document.getElementById("practice-feedback").textContent=side==="w"?"Your turn: find the first White move.":"Your turn: find Black's reply.";
    highlightPreviousMove();updateBoardChrome();
  }
  function hintMove(v){if(!practiceMode)return;const expected=v.moves[moveIndex];toast(expected?`Hint: look for ${expected}`:"The line is complete.");}

  function renderPractice(id){
    const v=findVariation(id||progress.last||"giuoco-piano-main");
    $app.innerHTML=`${pageHead("Practice","Reproduce an Italian Game line","Choose a variation and practise as White or Black.")}<div class="toolbar"><select id="practice-variation">${variations.map(x=>`<option value="${x.id}" ${x.id===v.id?"selected":""}>${escapeHtml(x.name)}</option>`).join("")}</select></div><div class="learning-layout"><section class="board-panel">${boardHeader(v.name,"PRACTICE BOARD")}<div id="board" class="board-wrap"></div><div class="board-controls"><button id="practice-reset" title="Reset" aria-label="Reset">↺</button><button id="practice-hint" title="Hint" aria-label="Hint">!</button></div><div class="board-caption"><span>Practice position</span><span id="board-turn">White to move</span></div></section><section class="lesson-panel"><h2>${escapeHtml(v.name)}</h2><label>Play as <select id="practice-side"><option value="w">White</option><option value="b">Black</option></select></label><p id="practice-status">Reproduce the mainline one move at a time.</p><div class="hero-actions"><button class="btn primary" id="practice-start">Start practice</button></div></section></div>`;
    initBoard(v);document.getElementById("practice-variation").onchange=e=>route("practice",e.target.value);document.getElementById("practice-reset").onclick=()=>board.position("start");document.getElementById("practice-hint").onclick=()=>toast(`Hint: ${v.moves[moveIndex]||"line complete"}`);
    document.getElementById("practice-start").onclick=()=>startSimplePractice(v,document.getElementById("practice-side").value);
  }
  function startSimplePractice(v,side){
    chess=new Chess();moveIndex=0;practiceMode=side;selectedSquare=null;clearLegalMoves();board.orientation(side==="b"?"black":"white");
    if(side==="b"){chess.move(v.moves[0]);moveIndex=1;board.position(chess.fen(),settings.animate);}
    else board.position(chess.fen(),settings.animate);
    const status=document.getElementById("practice-status");
    status.textContent=side==="w"?"Find the first White move.":"Find the first Black move.";
    highlightPreviousMove();updateBoardChrome();
  }

  function renderExplorer(id){
    const v=findVariation(id||progress.last||"giuoco-piano-main");
    const parent=findVariation(v.parent);
    $app.innerHTML=`${pageHead("Opening explorer","Interactive Italian Game tree","Navigate a local branch without an engine or live API.")}<div class="learning-layout"><section class="board-panel">${boardHeader(v.name,"EXPLORER BOARD")}<div id="board" class="board-wrap"></div><div class="board-controls"><button id="expl-first" aria-label="First move">|‹</button><button id="expl-prev" aria-label="Previous move">‹</button><button id="expl-next" aria-label="Next move">›</button><button id="expl-last" aria-label="Last move">›|</button></div><div class="board-caption"><span id="board-position">Starting position</span><span id="board-turn">White to move</span></div></section><section class="lesson-panel"><div class="eyebrow">${escapeHtml(v.family)}</div><h2>${escapeHtml(v.name)}</h2><p>${escapeHtml(v.intro)}</p><div class="notation">${notation(v)}</div><h3>Branch relationship</h3><p>${v.parent?`Parent: <button class="btn small" data-study="${parent.id}">${escapeHtml(parent.name)}</button>`:"This is a family-level starting variation."}</p><h3>Available curations</h3><div>${variations.filter(x=>x.parent===v.id).map(x=>`<button class="btn small" data-study="${x.id}" style="margin:3px">${escapeHtml(x.name)}</button>`).join("")||"<span style=\"color:var(--muted)\">No separate subvariation.</span>"}</div></section></div>`;
    initBoard(v);
    document.getElementById("expl-first").onclick=()=>setMove(v,0);
    document.getElementById("expl-prev").onclick=()=>setMove(v,Math.max(0,moveIndex-1));
    document.getElementById("expl-next").onclick=()=>setMove(v,Math.min(v.moves.length,moveIndex+1));
    document.getElementById("expl-last").onclick=()=>setMove(v,v.moves.length);
  }

  function renderPgn(){
    $app.innerHTML=`${pageHead("PGN tools","Import and export moves","Curated lessons remain separate from imported PGNs.")}<div class="learning-layout"><section class="board-panel">${boardHeader("Imported game","PGN VIEWER")}<div id="board" class="board-wrap"></div><div class="board-controls"><button id="pgn-first" aria-label="First move">|‹</button><button id="pgn-prev" aria-label="Previous move">‹</button><button id="pgn-next" aria-label="Next move">›</button><button id="pgn-last" aria-label="Last move">›|</button></div><div class="board-caption"><span id="board-position">Starting position</span><span id="board-turn">White to move</span></div></section><section class="lesson-panel"><h2>PGN workspace</h2><textarea id="pgn-input" rows="8" style="width:100%;border:1px solid var(--line);border-radius:8px;padding:10px" placeholder="Paste a PGN containing Italian Game moves"></textarea><div class="hero-actions"><button class="btn primary" id="pgn-import">Import PGN</button><button class="btn" id="pgn-copy">Copy PGN</button><button class="btn" id="pgn-download">Download PGN</button></div><div class="notation" id="pgn-notation"></div><p id="pgn-status">Imported PGN content is not added to the verified library.</p></section></div>`;
    let importedMoves=[],pgnIndex=0,importedPgn="";
    chess=new Chess();board=Chessboard("board",{draggable:false,position:"start",pieceTheme:p=>"assets/pieces/"+p+".svg",showNotation:settings.coords});
    practiceMode="demo";
    const rebuild=()=>{
      chess=new Chess();
      for(let i=0;i<pgnIndex;i++)try{chess.move(importedMoves[i]);}catch(e){break;}
      board.position(chess.fen(),settings.animate);
      document.querySelectorAll("#pgn-notation .move-token").forEach((b,i)=>b.classList.toggle("active",i===pgnIndex));
    };
    const setPgnIndex=i=>{pgnIndex=Math.max(0,Math.min(importedMoves.length,i));rebuild();}
    document.getElementById("pgn-import").onclick=()=>{
      const text=document.getElementById("pgn-input").value.trim();
      try{
        const temp=new Chess();
        temp.loadPgn(text,{strict:false});
        const hist=temp.history();
        if(!hist.length)throw new Error("No moves found");
        importedMoves=hist;importedPgn=text;pgnIndex=0;
        document.getElementById("pgn-notation").innerHTML=hist.map((m,i)=>`<button class="move-token" data-pgn-index="${i+1}">${i%2===0?Math.floor(i/2+1)+". ":""}${escapeHtml(m)}</button>`).join("");
        document.querySelectorAll("[data-pgn-index]").forEach(b=>b.onclick=()=>setPgnIndex(+b.dataset.pgnIndex));
        rebuild();document.getElementById("pgn-status").textContent=`Imported ${hist.length} moves for viewing only.`;
      }catch(e){document.getElementById("pgn-status").textContent="Could not read a valid PGN.";}
    };
    document.getElementById("pgn-first").onclick=()=>setPgnIndex(0);
    document.getElementById("pgn-prev").onclick=()=>setPgnIndex(pgnIndex-1);
    document.getElementById("pgn-next").onclick=()=>setPgnIndex(pgnIndex+1);
    document.getElementById("pgn-last").onclick=()=>setPgnIndex(importedMoves.length);
    document.getElementById("pgn-copy").onclick=async()=>{const text=document.getElementById("pgn-input").value.trim();try{await navigator.clipboard.writeText(text);toast("PGN copied");}catch(e){toast("Copy unavailable");}};
    document.getElementById("pgn-download").onclick=()=>{const blob=new Blob([document.getElementById("pgn-input").value||"[Event \"Imported Game\"]"],{type:"application/x-chess-pgn"});const a=document.createElement("a");a.href=URL.createObjectURL(blob);a.download="italian-game.pgn";a.click();URL.revokeObjectURL(a.href);};
  }

  function renderChallenges(){
    const challenges=[
      {q:"In the Fried Liver Attack, what is the first aggressive knight move?",options:["Ng5","Nxe5","Nc3","Nf7"],answer:"Ng5",hint:"The knight leaves f3 and targets f7 and h6.",e:"Ng5 begins the classic f7 pressure in the Two Knights."},
      {q:"Which square is the main target of the Fried Liver sacrifice?",options:["f7","d5","h7","c7"],answer:"f7",hint:"Look at the weakest pawn in the initial black position.",e:"Nxf7 sacrifices to expose the king."},
      {q:"In Giuoco Pianissimo, what quiet move prepares d4 later?",options:["d3","d4","f4","h3"],answer:"d3",hint:"White strengthens e4 and keeps the Italian bishop active.",e:"d3 maintains a compact and flexible centre."}
    ];
    let i=0;
    function draw(){const c=challenges[i];$app.innerHTML=`${pageHead("Training challenges","Practise Italian Game ideas","No engine. Only real opening knowledge.")}<article class="card challenge-card"><div class="eyebrow">Question ${i+1} of ${challenges.length}</div><h2>${c.q}</h2><div class="options">${c.options.map(o=>`<button class="btn option" data-option="${escapeHtml(o)}">${escapeHtml(o)}</button>`).join("")}</div><button class="btn small" id="challenge-hint">Hint</button><p id="challenge-feedback"></p></article>`;
      document.getElementById("challenge-hint").onclick=()=>document.getElementById("challenge-feedback").textContent=c.hint;
      document.querySelectorAll("[data-option]").forEach(b=>b.onclick=()=>{const ok=b.dataset.option===c.answer;b.classList.add(ok?"correct":"wrong");const fb=document.getElementById("challenge-feedback");fb.textContent=ok?`Correct. ${c.e}`:`That is not the answer. ${c.e}`;if(ok)setTimeout(()=>{i=(i+1)%challenges.length;draw()},1100);});
    }draw();
  }

  function renderProgress(){
    const values=Object.values(progress.lessons);const mastered=values.filter(x=>x.status==="Mastered").length,learning=values.filter(x=>x.status==="Learning").length,practising=values.filter(x=>x.status==="Practising").length;
    $app.innerHTML=`${pageHead("Learning progress","Your Italian Game progress","Progress is saved locally on this device.")}<div class="stat-grid"><div class="stat-card"><strong>${mastered}</strong><span>Mastered variations</span></div><div class="stat-card"><strong>${learning}</strong><span>Learning</span></div><div class="stat-card"><strong>${practising}</strong><span>Practising</span></div><div class="stat-card"><strong>${progress.recent?.length||0}</strong><span>Recently studied</span></div></div><div class="section-title"><h2>Smart review</h2></div><div class="cards">${(progress.recent||[]).slice(0,3).map(id=>variationCard(findVariation(id))).join("")||`<div class="card">Study a variation to begin your review schedule.</div>`}</div><div style="margin-top:20px"><button class="btn danger" id="reset-progress">Reset progress</button></div>`;
    document.getElementById("reset-progress").onclick=()=>{if(confirm("Reset all learning progress, favourites and recent lessons?")){progress={favorites:[],recent:[],lessons:{},last:null};save(progressKey,progress);render();toast("Progress reset");}};
  }
  function renderFavourites(){const fav=(progress.favorites||[]).map(findVariation).filter(Boolean);$app.innerHTML=`${pageHead("Favourites","Saved variations","Quick access to the lines you want to revisit.")}<div class="cards">${fav.map(v=>variationCard(v)).join("")||`<div class="card">No favourites yet.</div>`}</div>`}
  function renderSettings(){
    $app.innerHTML=`${pageHead("Settings","Board settings","Personalise the board and save your preferences.")}<div class="card"><h2>Board theme</h2><div class="theme-grid">${Object.entries(themes).map(([id,t])=>`<button class="theme-option ${settings.theme===id?"active":""}" data-theme="${id}"><div class="theme-preview" style="--theme-a:${t.a};--theme-b:${t.b}">${"<i></i>".repeat(16)}</div>${t.name}</button>`).join("")}</div><div class="setting-row"><label for="board-size">Board size</label><input id="board-size" type="range" min="320" max="560" value="${settings.size}"></div><div class="setting-row"><label>Show coordinates</label><input id="coords" type="checkbox" ${settings.coords?"checked":""}></div><div class="setting-row"><label>Flip board</label><input id="flip" type="checkbox" ${settings.flip?"checked":""}></div><div class="setting-row"><label>Previous move highlight</label><input id="prev-highlight" type="checkbox" ${settings.prev?"checked":""}></div><div class="setting-row"><label>Show legal moves</label><input id="dests" type="checkbox" ${settings.dests?"checked":""}></div><div class="setting-row"><label>Piece animation</label><input id="animate" type="checkbox" ${settings.animate?"checked":""}></div><div class="setting-row"><label>Sound</label><input id="sound" type="checkbox" ${settings.sound?"checked":""}></div></div>`;
    document.querySelectorAll("[data-theme]").forEach(b=>b.onclick=()=>{settings.theme=b.dataset.theme;save("iga-settings",settings);renderSettings();toast("Theme saved");});
    [["board-size","size"],["coords","coords"],["flip","flip"],["prev-highlight","prev"],["dests","dests"],["animate","animate"],["sound","sound"]].forEach(([id,key])=>{const el=document.getElementById(id);el.onchange=()=>{settings[key]=el.type==="checkbox"?el.checked:(+el.value||el.value);save("iga-settings",settings);if(!settings.dests)clearLegalMoves();if(board){resizeBoard();if(key==="flip")board.orientation(settings.flip?"black":"white");}}});
  }
  function renderGlossary(){
    const terms=[["Development","Improving a piece from its starting square to a useful post."],["Tempo","A move that also serves an immediate objective."],["Centre control","Influence over the central d4, e4, d5 and e5 squares."],["Gambit","A deliberate material or pawn sacrifice to gain activity."],["Pin","A piece that cannot move safely because a more valuable piece stands behind it."],["Fork","One move that attacks two or more targets at once."],["Discovered attack","Moving one piece to reveal the line of another."],["Open file","A file with no pawns blocking its use."],["King safety","Keeping the king protected from immediate tactical threats."],["Outpost","A protected square from which a piece cannot easily be attacked by pawns."],["Piece activity","The number of useful tasks and squares a piece can influence."],["Initiative","The ability to create threats that force the opponent to respond."]];
    $app.innerHTML=`${pageHead("Glossary","Chess terms","Clear explanations for Italian Game study.")}<div class="glossary-grid">${terms.map(([n,d])=>`<article class="card glossary-item"><h3>${n}</h3><p>${d}</p></article>`).join("")}</div>`;
  }
  function renderAbout(){
    $app.innerHTML=`${pageHead("About","Italian Game Academy","A free, account-free learning platform focused exclusively on the Italian Game.")}<div class="card" style="max-width760px"><h2>Our approach</h2><p>Lessons use established Italian Game structures, practical plans and clearly identified main lines. The site does not provide engine analysis or live opponent play. Opening theory is simplified for learners and can change at advanced levels.</p><h2>Privacy</h2><p>Progress and board preferences are stored only in localStorage in your browser. No account or server is required.</p><h2>Position sources</h2><p>Move sequences and names follow established Italian Game theory and commonly recognised opening classifications. ECO codes are shown only where a recognized opening classification is available.</p></div>`;
  }

  document.addEventListener("click",e=>{
    const routeEl=e.target.closest("[data-route]");
    if(routeEl){route(routeEl.dataset.route);document.getElementById("sidebar").classList.remove("open");}
    const study=e.target.closest("[data-study]");
    if(study){route("study",study.dataset.study);}
    const family=e.target.closest("[data-family]");
    if(family){route("library");setTimeout(()=>{const ff=document.getElementById("family-filter");if(ff){ff.value=family.dataset.family;filterLibrary();}},0);}
    const fav=e.target.closest("[data-fav]");
    if(fav){const id=fav.dataset.fav;progress.favorites=progress.favorites||[];if(progress.favorites.includes(id))progress.favorites=progress.favorites.filter(x=>x!==id);else progress.favorites.push(id);save(progressKey,progress);toast(progress.favorites.includes(id)?"Added to favourites":"Removed from favourites");render();}
    const tab=e.target.closest("[data-tab]");
    if(tab){document.querySelectorAll(".lesson-tabs button").forEach(b=>b.classList.remove("active"));tab.classList.add("active");const v=findVariation(currentRoute().param||progress.last||"giuoco-piano-main");renderLesson(v,tab.dataset.tab);}
    const tabGo=e.target.closest("[data-tab-go]");
    if(tabGo){const lessonTab=document.querySelector('[data-tab="practice"]');if(lessonTab)lessonTab.click();}
  });
  window.addEventListener("hashchange",render);
  window.addEventListener("resize",()=>resizeBoard());
  document.getElementById("menu-toggle").onclick=()=>document.getElementById("sidebar").classList.toggle("open");
  if(!location.hash)location.hash="home";
  render();
})();
