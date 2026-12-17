"use strict";

function initialiseTrainer(trainer) {
  const deduction = trainer.id === "bhd";
  if (deduction) trainer = {...trainer,cases:trainer.cases.map(item => ({...item}))};
  const { cases } = trainer;
  const sequence = trainer.id === "4lll" ? fourLookSession(trainer) : null;
  const isBH = trainer.id === "bh";
  const setupView = isBH && cases[0].views.length === 4 ? cases[0].views[0] : null;
  function labelFor(name,view) {
    if (deduction) return bhAnswerLabel(name);
    if (sequence) return sequence.label(name);
    if (!isBH) return caseLabel(trainer,name,view);
    const {id} = cases.find(item => item.name === name);
    const aliases = caseNicknames.bh;
    return aliases?.[view ? bhKey(id,view) : id] || aliases?.[id] || bhGuideNames[name];
  }
  if (trainer.id === "bh") byId("deduction-link").hidden = false;
  const shortcuts = "1234567890-=";
  if (trainer.id === "pll" || deduction) byId("bh-link").hidden = false;
  const code = trainer.id.toUpperCase();
  byId("drill").hidden = false;
  byId("trainer-title").textContent = trainer.title;
  byId("prompt").textContent = trainer.prompt;
  byId("cases-heading").textContent = code + " cases";
  byId("question").textContent = trainer.question ?? "Which " + code + " case is this?";
  byId("legend").textContent = trainer.legend ?? "Other stickers";

  const pair = trainer.format === "pair-v1";
  const colours = trainer.axes?.map(([name, opposite]) => {
    const fills = [name,opposite].map(n => cubePalette.colours.find(c => c.name === n).fill);
    return { name, label: name + " / " + opposite, fill: "linear-gradient(90deg," + fills[0] + " 50%," + fills[1] + " 50%)" };
  }) ?? cubePalette.colours;
  const previewLabel = pair ? "Pair preview" : "Cube preview";
  if (pair) {
    byId("stage").setAttribute("aria-label","Colour pair");
    byId("stage-legend").hidden = true;
    byId("stage-label").textContent = previewLabel;
    byId("colours-heading").textContent = "Top / bottom axis";
    byId("colours").className = "choices axes";
  }
  const timing = createTiming(trainer);
  const choose = (items) => items[Math.floor(Math.random() * items.length)];
  const display = pair ? createPair(trainer, byId("cube")) : createCube(trainer);
  if (!deduction) setupGuide(trainer);
  const selectedColours = new Set(trainer.allColours ? colours.map(c => c.name) : ["White", "Yellow"]);
  const selectedCases = new Set(trainer.defaults ?? cases.map(c => c.name));
  const setup = byId("setup");
  const training = byId("training");
  const answers = byId("answers");
  const feedback = byId("feedback");
  const next = byId("next");
  let previewColour = colours[1];
  let activeRound;
  let answered = 0;
  let correct = 0;
  let audioContext;

  async function playFeedbackSound(matched) {
    if (!window.AudioContext) return;
    try {
      audioContext ??= new AudioContext();
      if (audioContext.state !== "running") await audioContext.resume();
      const start = audioContext.currentTime;
      const tones = matched
        ? [{ frequency: 740, offset: 0, duration: 0.16 }, { frequency: 988, offset: 0.08, duration: 0.20 }]
        : [{ frequency: 115, offset: 0, duration: 0.24 }];
      for (const { frequency, offset, duration } of tones) {
        const onset = start + offset;
        const end = onset + duration;
        const oscillator = audioContext.createOscillator();
        const gain = audioContext.createGain();
        oscillator.type = matched ? "sine" : "sawtooth";
        oscillator.frequency.setValueAtTime(frequency, onset);
        gain.gain.setValueAtTime(0.001, onset);
        gain.gain.linearRampToValueAtTime(matched ? 0.14 : 0.09, onset + 0.012);
        gain.gain.exponentialRampToValueAtTime(0.001, end);
        oscillator.connect(gain);
        gain.connect(audioContext.destination);
        oscillator.addEventListener("ended", () => {
          oscillator.disconnect();
          gain.disconnect();
        }, { once: true });
        oscillator.start(onset);
        oscillator.stop(end);
      }
    } catch {
      // Visual feedback remains available if audio is blocked.
    }
  }

  function makeChoices(container, options, selection, onToggle) {
    options.forEach(({ name, fill, label }) => {
      const button = document.createElement("button");
      button.className = "choice";
      button.setAttribute("aria-pressed", selection.has(name));
      const icon = document.createElement("span");
      icon.className = fill ? "dot" : "tick";
      icon.setAttribute("aria-hidden", "true");
      if (fill) icon.style.setProperty("--dot", fill);
      button.append(icon, label ?? name);
      button.addEventListener("click", () => {
        const selected = !selection.has(name);
        if (selected) selection.add(name);
        else selection.delete(name);
        button.setAttribute("aria-pressed", selected);
        onToggle(name, selected);
        updateSetup();
      });
      container.append(button);
    });
  }

  function updateSetup() {
    byId("colour-count").textContent = selectedColours.size + " selected";
    byId("case-count").textContent = selectedCases.size + " selected";
    if (sequence) byId("case-options").hidden = true;
    const ready = selectedColours.size >= 1 && selectedCases.size >= 2;
    byId("start").disabled = !ready;
    byId("start-hint").textContent = ready ? "Cases and colours are randomised." :
      pair ? "Select at least one axis and two cases." : "Select at least one colour and two cases.";
    if (sequence) byId("start-hint").textContent = ready ? "One top colour per round. A miss keeps you on the same step." : "Select a top colour.";
    const preview = trainer.preview ?? cases[1].views[0];
    if (deduction) setRequest(preview);
    display(preview, previewColour);
  }

  function setRequest(view) {
    const request = byId("bh-request");
    request.hidden = false;
    request.textContent = (view[6] === "Solved" ? "Corners solved" : view[6]) + " · " + bhTurns[view[7]] +
      (byId("bh-assisted").checked ? " · Seeing " + bhAnswerLabel(view[8]) : "");
    byId("question").textContent = "Which BH at " + bhSides[view[7]].toLowerCase() + "?";
  }

  function updateScore() {
    byId("score").textContent = correct + " / " + answered + " correct";
  }

  function showRound(message = "Choose a case.") {
    byId("why").hidden = true;
    const pool = sequence ? sequence.pool() : cases.filter(({ name }) => selectedCases.has(name));
    const colour = sequence?.colour ?? choose(colours.filter(({ name }) => selectedColours.has(name)));
    const chosenCase = choose(pool.filter(c => c.views.length > 1 ||
      c.name !== activeRound?.name || colour !== activeRound.colour));
    const views = chosenCase.views;
    const fresh = views.filter(view => activeRound?.name !== chosenCase.name ||
      activeRound.colour !== colour || activeRound.view !== view);
    const view = choose(fresh.length ? fresh : views);
    activeRound = { name: chosenCase.name, colour, view, pool, answered: false };
    if (sequence) sequence.present(colour);
    else byId("stage-label").textContent = "Case " + (answered + 1);
    if (deduction) {
      byId("bh-review").hidden = true;
      setRequest(view);
    }
    display(view, colour);
    timing.present(chosenCase, view, colour.name);
    answers.replaceChildren();
    pool.forEach(({ name, id }, index) => {
      const button = document.createElement("button");
      button.className = "answer";
      button.value = name;
      const key = document.createElement("kbd");
      key.textContent = shortcuts[index];
      key.setAttribute("aria-hidden", "true");
      button.setAttribute("aria-keyshortcuts", shortcuts[index]);
      button.append(labelFor(name,activeRound.view), key);
      button.addEventListener("click", event => answer(name, id, button, event));
      answers.append(button);
    });
    feedback.className = message === "Choose a case." ? "feedback" : "feedback good";
    feedback.textContent = message;
    next.hidden = true;
    byId("question").focus();
  }

  function answer(name, id, clicked, event) {
    if (training.hidden || activeRound.answered || !timing.answer(id, event)) return;
    activeRound.answered = true;
    answered += 1;
    const matched = name === activeRound.name;
    void playFeedbackSound(matched);
    if (deduction) {
      if (matched) correct++;
      updateScore();
      for (const [i,item] of cases.filter(c => selectedCases.has(c.name)).entries()) {
        const button = answers.children[i];
        if (item.name === activeRound.name) button.classList.add("correct");
        button.disabled = true;
      }
      if (!matched) clicked.classList.add("incorrect");
      feedback.className = matched ? "feedback good" : "feedback wrong";
      feedback.textContent = (matched ? "Correct. " : "Answer: ") + bhAnswerLabel(activeRound.name);
      bhReview(activeRound.view,activeRound.colour);
      next.hidden = false;
      next.focus();
      return;
    }
    if (matched) {
      correct += 1;
      updateScore();
      const completed = sequence?.advance();
      showRound(completed ? "Round complete! " + labelFor(name,activeRound.view) + " was correct." :
        "Correct. " + labelFor(name,activeRound.view) + ".");
      return;
    }
    updateScore();
    clicked.classList.add("incorrect");
    for (const button of answers.children) {
      if (button.value === activeRound.name) button.classList.add("correct");
      button.disabled = true;
    }
    feedback.className = "feedback wrong";
    feedback.textContent = "The case was " + labelFor(activeRound.name,activeRound.view) + ".";
    if (sequence || trainer.groups || lessons[trainer.id]) {
      const explanation = recognise(trainer.id, activeRound.view, activeRound.colour.name)[1];
      byId("why").textContent = isBH
        ? explanation.replace(activeRound.name, () => labelFor(activeRound.name,activeRound.view))
        : explanation;
      byId("why").hidden = false;
    }
    next.hidden = false;
    next.focus();
  }


  makeChoices(byId("colours"), colours, selectedColours, (name, selected) => {
    if (selected) previewColour = colours.find((colour) => colour.name === name);
    else if (previewColour.name === name) {
      previewColour = colours.find((colour) => selectedColours.has(colour.name)) ??
        { name: "Grey", fill: "#565e71" };
    }
  });
  function drawChoices() {
    byId("cases").replaceChildren();
    makeChoices(byId("cases"), cases.map(c => ({...c,label:labelFor(c.name,c.views.length === 4 ? c.views[0] : null)})), selectedCases, () => {});
  }
  if (deduction) setupBHDeductions(trainer,() => { drawChoices(); updateSetup(); });
  if (!sequence) drawChoices();
  if (trainer.presets) {
    const controls = byId("presets");
    controls.hidden = false;
    for (const [title, ...names] of trainer.presets) {
      const button = document.createElement("button");
      button.className = "secondary";
      button.textContent = isBH && names.length === 2
        ? names.map(name => labelFor(name,setupView)).join(" / ")
        : title;
      button.onclick = () => {
        selectedCases.clear();
        cases.forEach(({name}, i) => {
          const enabled = !names.length || names.includes(name);
          if (enabled) selectedCases.add(name);
          byId("cases").children[i].setAttribute("aria-pressed", enabled);
        });
        updateSetup();
      };
      controls.append(button);
    }
  }
  updateSetup();

  let starting = false;
  byId("start").addEventListener("click", async () => {
    if (starting) return;
    starting = true;
    byId("start").disabled = true;
    const owner = await timing.owner();
    starting = false;
    updateSetup();
    if (byId("start").disabled) return;
    timing.start(cases.filter(c => selectedCases.has(c.name)).map(c => c.id), [...selectedColours], owner,
      deduction ? { assisted: !!byId("bh-assisted").checked, labels: byId("bh-names").value || "both" } : undefined);
    answered = correct = 0;
    activeRound = undefined;
    sequence?.reset();
    setup.hidden = true;
    if (deduction) byId("bh-study").hidden = true;
    if (["zbll","oll","ollcp","1lll"].includes(trainer.id)) {
      byId("learn").open = false;
      byId("learn").hidden = true;
    }
    byId("example").hidden = true;
    training.hidden = false;
    byId("score").hidden = false;
    updateScore();
    showRound();
  });
  next.addEventListener("click", () => showRound());
  function endSession() {
    timing.close();
    if (deduction) byId("bh-study").hidden = false;
    if (["zbll","oll","ollcp","1lll"].includes(trainer.id)) byId("learn").hidden = false;
    byId("example").hidden = false;
    training.hidden = true;
    setup.hidden = false;
    byId("score").hidden = true;
    byId("stage-label").textContent = previewLabel;
    updateSetup();
    byId("start").focus();
  }
  byId("settings").addEventListener("click", endSession);
  window.addEventListener("pagehide", () => { if (!training.hidden) endSession(); });
  document.addEventListener("keydown", (event) => {
    if (training.hidden || event.repeat || event.altKey || event.ctrlKey || event.metaKey) return;
    const i = shortcuts.indexOf(event.key);
    if (i >= 0 && !activeRound.answered) {
      const item = activeRound.pool[i];
      if (item) answer(item.name, item.id, answers.children[i], event);
    }
  });
}
