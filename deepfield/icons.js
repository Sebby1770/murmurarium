function icons() {
  const paths={
    waves:"M2 6q3-3 5 0t5 0t5 0t5 0M2 12q3-3 5 0t5 0t5 0t5 0M2 18q3-3 5 0t5 0t5 0t5 0",
    dive:"M12 2v14m-5-5 5 5 5-5M2 21q3-3 5 0t5 0t5 0t5 0",
    camera:"M3 7h5l2-3h4l2 3h5v13H3zM16 13a4 4 0 1 1-8 0 4 4 0 0 1 8 0",
    boost:"m5 18 7-6 7 6M5 11l7-6 7 6",
    pause:"M8 5v14m8-14v14",
    orbit:"M12 2l9 19-9-5-9 5 9-19Zm0 0v14",
    stars:"M6 6a2 2 0 1 1-4 0 2 2 0 1 1 4 0m6 12a2 2 0 1 1-4 0 2 2 0 1 1 4 0M5 8l4 8m2-1 5-7m-3-3 3-1 1-3 1 3 3 1-3 1-1 3-1-3zM18 15h4m-2-2v4",
    rotate:"M4 10a8 8 0 1 1 1 7M4 4v6h6",
    plus:"M12 4v16M4 12h16", folder:"M3 19V5h7l2 3h9v11z M3 11h18",
    help:"M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0M9 9a3 3 0 1 1 5 2.24q-2 1-2 3M12 17h.02",
    arrow:"M4 12h16m-7-7 7 7-7 7",back:"M20 12H4m7 7-7-7 7-7",
    close:"M5 5l14 14M5 19 19 5", cross:"M4 12a8 8 0 1 1 16 0 8 8 0 0 1-16 0M12 1v6m0 10v6M1 12h6m10 0h6",
    random:"M3 6h2c7 0 7 12 14 12h2m-3-3 3 3-3 3 M3 18h2q2 0 4-3m6-6q1-3 4-3h2m-3-3 3 3-3 3",
    upload:"M12 16V3m-5 5 5-5 5 5M3 16v5h18v-5",download:"M12 3v13m-5-5 5 5 5-5M3 16v5h18v-5",
    check:"m4 12 5 5L20 6", lock:"M6 10V8a6 6 0 0 1 12 0v2M4 10h16v11H4zM12 14v3",
    play:"M6 4v16l13-8z", sound:"M11 3 5 9H2v6h3l6 6V3ZM15 8q4 4 0 8m3-12q8 8 0 16",
    tune:"M2 5h10m4 0h6M2 12h4m4 0h12M2 19h12m4 0h4M12 3h4v4h-4zM6 10h4v4H6zM14 17h4v4h-4z",
    mute:"M11 3 5 9H2v6h3l6 6V3ZM16 9l6 6m0-6-6 6",
    radio:"M4 10v4m4-8v12m4-15v18m4-15v12m4-8v4",
  };
  document.querySelectorAll("[data-icon]").forEach(item=>{
    const key=item.dataset.icon;
    item.querySelector("svg")?.remove();
    if (!paths[key]) return;
    item.insertAdjacentHTML("afterbegin",'<svg aria-hidden="true" viewBox="0 0 24 24"><path d="'+paths[key]+'"/></svg>');
  });
}
