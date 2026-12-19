"use strict";

function initialiseTrainer(trainer) {
  const { cases } = trainer;
  const sequence = trainer.id === "4lll" ? fourLookSession(trainer) :
    trainer.id === "zb" ? zbSession(trainer) : null;
  const isBH = trainer.id === "bh";
  const setupView = isBH && cases[0].views.length === 4 ? cases[0].views[0] : null;
  function labelFor(name,view) {
    if (sequence) return sequence.label(name,view);
    if (!isBH) return caseLabel(trainer,name,view);
    const {id} = cases.find(item => item.name === name);
    const aliases = caseNicknames.bh;
    return aliases?.[view ? bhKey(id,view) : id] || aliases?.[id] || bhGuideNames[name];
  }
  const shortcuts = "1234567890-=";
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
  setupGuide(trainer);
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

  const filters = sequence?.filters?.(selectedCases,makeChoices,updateSetup);
  function updateSetup() {
    byId("colour-count").textContent = selectedColours.size + " selected";
    byId("case-count").textContent = selectedCases.size + " selected";
    if (sequence) byId("case-options").hidden = true;
    const ready = selectedColours.size >= 1 && selectedCases.size >= 2;
    byId("start").disabled = !ready;
    byId("start-hint").textContent = ready ? "Cases and colours are randomised." :
      pair ? "Select at least one axis and two cases." : "Select at least one colour and two cases.";
    if (sequence) byId("start-hint").textContent = ready ? "One top colour per round. A miss keeps you on the same step." : "Select a top colour.";
    if (filters) {
      const state = filters.update(previewColour);
      byId("start").disabled = !selectedColours.size || !state.ready;
      byId("start-hint").textContent = selectedColours.size ? state.hint : "Select a top colour.";
      display(state.view,previewColour);
      return;
    }
    const preview = trainer.preview ?? cases[1].views[0];
    display(preview, previewColour);
  }

  function updateScore() {
    byId("score").textContent = correct + " / " + answered + " correct";
  }

  function randomQuestion(pool,colour) {
    const chosenCase = choose(pool.filter(c => c.views.length > 1 ||
      c.name !== activeRound?.name || colour !== activeRound.colour));
    const views = chosenCase.views;
    const fresh = views.filter(view => activeRound?.name !== chosenCase.name ||
      activeRound.colour !== colour || activeRound.view !== view);
    return {item:chosenCase,view:choose(fresh.length ? fresh : views)};
  }

  function showRound(message = "Choose a case.") {
    byId("why").hidden = true;
    const pool = sequence ? sequence.pool() : cases.filter(({ name }) => selectedCases.has(name));
    const colour = sequence?.colour ?? choose(colours.filter(({ name }) => selectedColours.has(name)));
    const {item:chosenCase,view} = sequence?.pick?.(choose) ?? randomQuestion(pool,colour);
    activeRound = { name: chosenCase.name, colour, view, pool, answered: false };
    if (sequence) sequence.present(colour);
    else byId("stage-label").textContent = "Case " + (answered + 1);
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
    timing.start(cases.filter(c => selectedCases.has(c.name)).map(c => c.id), [...selectedColours], owner, filters?.settings());
    answered = correct = 0;
    activeRound = undefined;
    sequence?.reset();
    setup.hidden = true;
    if (["zbll","oll","ollcp","1lll"].includes(trainer.id)) {
      byId("learn").open = false;
      byId("learn").hidden = true;
    }
    byId("example").hidden = true;
    training.hidden = false;
    byId("score").hidden = false;
    updateScore();
    showRound();
    if (filters) byId("stage").scrollIntoView?.({block:"start"});
  });
  next.addEventListener("click", () => showRound());
  function endSession() {
    timing.close();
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
