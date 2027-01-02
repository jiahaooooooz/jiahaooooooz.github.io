"use strict";

(() => {
  // Keep these tables in file order. scripts/graphics-images.cjs refreshes the
  // 560 AVIF/WebP and 960 AVIF/WebP fingerprints independently of playback order.
  const graphicsVersions = [
    ["7bafa98c","e2b2fd42","7db3b112","02904dad"],
    ["1784562e","349258eb","2d63671a","2a3ed057"],
    ["a57e7049","d4563931","9e9ec7ac","e8031aa8"],
    ["02132ba7","bbcb6736","963d2f36","df3a088f"],
    ["7513acad","dbc1a6f9","3d658a2f","2feb5b2f"],
    ["e3d79da6","bd2a6743","e29e9de2","c66abc76"],
    ["5426be9e","b1fd922a","2feef3ff","2362eede"],
    ["dbba9ae6","b2d7c66e","2ca793c1","16413411"],
    ["f628e08c","4225d794","14ea27e2","b68ad7dc"],
    ["6b2668dd","92f3e784","8f480754","4cb7c2fa"],
    ["c09caf6e","6727eced","a2ef6ec2","bacab361"],
    ["cd650de9","e957732e","c5128a86","f995bb94"],
    ["9054ad58","b59dfa26","5a8f61ea","18e41eb9"],
    ["7225c589","99f713dd","9e80ef52","128224bd"],
    ["22607756","3b19e6a4","a44d3780","2de932e3"],
    ["3d134b05"],
    ["4f9bc46b","ebc5f87a","87599dba","de8aed65"],
    ["ceb982ff","0e6b35d7","bd908e0d","7b782181"],
    ["510cfed3","c4c22b4e","215bdd42","84feeb35"],
    ["34a01d26","493450b3","fcf978af","47a967ee"],
    ["de2e51d2","ebdb7392","b930e329","18dca6a3"],
    ["91182d31","4be3b54f","db52ab94","ccbdfcb6"]
  ];
  const graphicsTitles = [
    "数字与模糊文字排版", "设计在此", "人像与绿色手势", "表情符号与对话框",
    "FORM 字母与物件", "橙色工作坊海报", "Looking back on past emotional biases",
    "如何养活一棵仙人掌，封面", "如何养活一棵仙人掌，装帧", "森之书，封面",
    "森之书，折页", "森之书，第一章", "森之书，第二章", "森之书，跨页",
    "球面字标", "隔墙有眼", "三朵花", "黑白视觉识别系统",
    "Hv4 户外海报", "Hv4 工作证", "Hv4 站台海报", "黄色文字海报"
  ];

  const modelingVersions = [
    ["223253af","ee79c2a5","44675660","b682a684"],
    ["5e7cfebb","8ed24184","160fd6f3","dc9e1920"],
    ["05c1e302","bafbed1c","941d1fec","9469134a"],
    ["e915a3f8","8303a24a","a758f5df","f731c858"],
    ["f70f2847","4da27d7a","3a3b96a6","3ea9b895"],
    ["c81cf940","91fed4b9","4f8c5640","26065d77"]
  ];
  const modelingTitles = [
    "两种形态的机器人产品渲染", "五组立式装置的灯光渲染", "立方体切割与组合练习",
    "机甲模型渲染", "模块结构分解图", "Rhino 履带车辆建模视图"
  ];

  const drawingVersions = [
    ["02cec401","d1f865a7","149cbbf0","a9f1f3a8"],
    ["9c034b68","80c491e3","e92f3f14","13db3316"],
    ["f9bb4d53","ef405b95","5e2d9ac9","43f79aeb"],
    ["7130bacf","45e4011a","6e3c3eac","e5047fed"],
    ["ebf9b1af","93df1b5c","8feb56e0","c9cd725b"],
    ["50d512b8","70c14bb7","1a9dd6db","678e4f89"],
    ["99e140ee","9e9c4e20","a2e363b9","221e23f1"]
  ];
  const drawingTitles = [
    "短发人物素描", "墨色剪影与人物肖像", "红色笔触肌理", "红蓝人物剪影",
    "灰色机甲动态速写", "黑红机甲特写", "砖块砸中表情的插画"
  ];

  function prints(folder, versions, titles) {
    return versions.map((hashes, i) => ({
      file: "assets/other/" + folder + "/" + String(i + 1).padStart(2, "0"),
      hashes,
      title: titles[i]
    }));
  }

  const graphics = prints("graphics", graphicsVersions, graphicsTitles);
  const modeling = prints("modeling", modelingVersions, modelingTitles);
  const [portrait, inkPortrait, brushwork, figures, mechSketch, mechDetail, brick] =
    prints("drawing", drawingVersions, drawingTitles);
  const collections = {
    // Figma 338:3264 and 374:3544, left to right.
    graphics: [...graphics.slice(0, 15), brick, ...graphics.slice(15)],
    modeling: [...modeling, brushwork, figures, mechSketch, mechDetail, portrait, inkPortrait]
  };
  for (const stage of document.querySelectorAll(".graphics-stage")) {
    stage.addEventListener("scriptready", () => mount(stage, collections[stage.dataset.gallery]), { once: true });
  }

  function mount(stage, slides) {
    const hint = stage.querySelector(".action-toast");
    const square = stage.querySelector(".graphics-frame");
    const pictures = [...square.querySelectorAll("picture")];
    const dwell = 1000, fastDwell = 200, holdDelay = 280;
    let current, pending, timer, holdTimer, press;
    let visible = false, hovering = false, manual = false;
    const still = () => reducedMotion.matches || saveBandwidth();

    // Only one frame ahead. Never repoint the displayed image, even on a
    // slow connection or if the user's next action changes the direction.
    function prepare(index) {
      if (pending?.index === index) return pending;
      const picture = pictures.find(p => p !== current?.picture);
      const source = picture.firstElementChild;
      const img = picture.lastElementChild;
      const { file, hashes, title } = slides[index];
      const next = pending = { index, picture };
      if (hashes.length === 1) {
        source.removeAttribute("srcset");
        img.src = file + ".jpg?v=" + hashes[0];
      } else {
        const large = !saveBandwidth() && square.clientWidth * Math.min(2, devicePixelRatio) > 560;
        const prefix = file + (large ? "-960" : "-560");
        source.srcset = prefix + ".avif?v=" + hashes[large ? 2 : 0];
        img.src = prefix + ".webp?v=" + hashes[large ? 3 : 1];
      }
      img.alt = title + "（" + (index + 1) + "/" + slides.length + "）";
      next.ready = img.decode().catch(async error => {
        if (pending !== next || !source.srcset) throw error;
        // An AVIF-capable browser can still receive a corrupt or missing print.
        source.removeAttribute("srcset");
        await img.decode();
      }).then(() => {
        if (pending !== next) return false;
        img.classList.toggle("landscape", img.naturalWidth >= img.naturalHeight);
        img.classList.toggle("phone-print", stage.dataset.gallery === "graphics" && index === 6);
        return true;
      }, () => false);
      return next;
    }

    function show(next) {
      if (current) current.picture.hidden = true;
      next.picture.hidden = false;
      current = next;
      pending = null;
      // Only count the gesture when it actually changes the print, even on a slow connection.
      if (press?.fast && !hint.hasAttribute("data-completed")) {
        hint.setAttribute("data-completed", "");
        projects.hideToast(hint);
      }
      sync();
    }

    function queue(index, delay) {
      const next = prepare(index);
      clearTimeout(timer);
      const ticket = timer = setTimeout(async () => {
        const ready = await next.ready;
        if (ticket !== timer || pending !== next) return;
        if (ready) show(next);
        else {
          pending = null;
          // Preserve the last good print if both formats fail. A missing file
          // shouldn't stall an entire loop or trigger unbounded retries.
          if (visible && !document.hidden && navigator.onLine && !still() && !manual) {
            const following = (index + 1) % slides.length;
            if (following !== (current?.index ?? 0)) queue(following, dwell);
          }
        }
      }, delay);
    }

    function sync() {
      clearTimeout(timer);
      timer = null;
      if (current && visible && !document.hidden && !still()) projects.showToast(hint);
      else projects.hideToast(hint);
      if (document.hidden) return;
      if (!current) return queue(0, 0);
      if (!visible || still() || manual || hovering || (press && !press.fast)) return;
      queue((current.index + 1) % slides.length, press?.fast ? fastDwell : dwell);
    }

    function hover(over) {
      if (press || hovering === over) return;
      hovering = over;
      // Pointer capture on release can emit another pointerover. It must
      // never cancel a manual step, even while its image is decoding.
      if (!manual && !still()) sync();
    }
    stage.addEventListener("pointerover", event => {
      if (event.pointerType === "mouse") hover(event.target.matches("img"));
    });
    stage.addEventListener("pointerleave", () => hover(false));
    stage.addEventListener("pointerdown", event => {
      if (!event.isPrimary || event.button !== 0 || !current || press) return;
      // Latch the hit at press time. A wider print sliding under the pointer
      // on the next cut must not turn a fast hold into an image hover.
      stage.setPointerCapture(event.pointerId);
      press = { id: event.pointerId, fast: false };
      manual = hovering = false;
      sync();
      if (event.target.matches("img") || still()) return;
      holdTimer = setTimeout(() => {
        if (still()) return;
        press.fast = true;
        queue((current.index + 1) % slides.length, 0);
      }, holdDelay);
    });

    function release(event) {
      if (!press || event.pointerId !== press.id) return;
      clearTimeout(holdTimer);
      press = null;
      hovering = event.pointerType === "mouse" && current.picture.lastElementChild.matches(":hover");
      if (event.type === "pointerup" && still()) queue((current.index + 1) % slides.length, 0);
      else sync();
    }
    for (const type of ["pointerup", "pointercancel", "lostpointercapture"]) stage.addEventListener(type, release);
    stage.addEventListener("keydown", event => {
      if (!current || press || !["ArrowLeft", "ArrowRight"].includes(event.key)) return;
      event.preventDefault();
      manual = true;
      const direction = event.key === "ArrowLeft" ? -1 : 1;
      queue((current.index + direction + slides.length) % slides.length, 0);
    });
    stage.addEventListener("blur", () => { manual = false; sync(); });

    function reset() {
      clearTimeout(holdTimer);
      press = null;
      manual = hovering = false;
      sync();
    }
    new IntersectionObserver(entries => {
      visible = entries[entries.length - 1].intersectionRatio >= .2;
      if (visible) sync();
      else reset();
    }, { threshold: .2 }).observe(square);
    window.addEventListener("blur", reset);
    document.addEventListener("visibilitychange", reset);
    window.addEventListener("online", sync);
    reducedMotion.addEventListener("change", reset);
    navigator.connection?.addEventListener("change", sync);
  }
})();
