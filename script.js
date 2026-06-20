let health = 15;
let armor = 2;
let ap = 3;
let startingAP = 3;
let activeProfile = "selene";
let rollHistory = [];
let calculatedFutureUsed = false;
let pendingRollResult = null;

const championProfiles = {
  selene: {
    name: "Selene",
    icon: "☾",
    health: 15,
    armor: 2,
    ap: 3,
    attributes: {
      might: 1,
      speed: 4,
      resolve: 2,
      focus: 5,
      influence: 3
    },
    passiveTitle: "Passive — Calculated Future",
    passiveText: "Once per turn, after a D20 roll, you may increase or decrease the result by 1.",
    basic: "Basic Attack: 1 AP → 1 Damage",
    signatureName: "Command Reality",
    signatureAttribute: "focus",
    signatureDifficulty: 17,
    signatureCost: 2,
    signatureSuccess: "Draw 1 card.",
    signatureNat20: "Draw 2 cards.",
    signatureNat1: "Opponent draws 1 card."
  },
  mark: {
    name: "Mark",
    icon: "⚔",
    health: 18,
    armor: 2,
    ap: 2,
    attributes: {
      might: 5,
      speed: 2,
      resolve: 4,
      focus: 1,
      influence: 3
    },
    passiveTitle: "Passive — Berserker Spirit",
    passiveText: "When Mark is below half health, gain +1 AP and add +2 Might to all Might checks.",
    basic: "Basic Attack: 1 AP → 1 Damage",
    signatureName: "Rage Surge",
    signatureAttribute: "might",
    signatureDifficulty: 18,
    signatureCost: 2
  },
  custom: {
    name: "Custom Champion",
    icon: "♙",
    health: 20,
    armor: 0,
    ap: 6,
    attributes: {
      might: 3,
      speed: 3,
      resolve: 3,
      focus: 3,
      influence: 3
    },
    passiveTitle: "Passive — Custom",
    passiveText: "Use this slot for testing a custom Champion.",
    basic: "Basic Attack: 1 AP → 1 Damage",
    signatureName: "Signature Ability",
    signatureAttribute: "focus",
    signatureDifficulty: 17,
    signatureCost: 2
  }
};

let attributes = { ...championProfiles.selene.attributes };

const defaultAppSettings = {
  diceAnimation: true,
  haptics: true,
  sounds: false,
  theme: "arcane"
};

let appSettings = { ...defaultAppSettings };

function loadAppSettings() {
  try {
    const saved = JSON.parse(localStorage.getItem("cuAppSettings") || "null");
    appSettings = { ...defaultAppSettings, ...(saved || {}) };
  } catch (e) {
    appSettings = { ...defaultAppSettings };
  }
  applyTheme(appSettings.theme);
}

function saveAppSettings() {
  localStorage.setItem("cuAppSettings", JSON.stringify(appSettings));
}

function syncSettingsUI() {
  const dice = document.getElementById("settingDiceAnimation");
  const haptics = document.getElementById("settingHaptics");
  const sounds = document.getElementById("settingSounds");
  if (dice) dice.checked = !!appSettings.diceAnimation;
  if (haptics) haptics.checked = !!appSettings.haptics;
  if (sounds) sounds.checked = !!appSettings.sounds;
}

function saveSettingsFromUI() {
  appSettings.diceAnimation = !!document.getElementById("settingDiceAnimation")?.checked;
  appSettings.haptics = !!document.getElementById("settingHaptics")?.checked;
  appSettings.sounds = !!document.getElementById("settingSounds")?.checked;
  saveAppSettings();
}

function setTheme(themeName) {
  appSettings.theme = themeName;
  saveAppSettings();
  applyTheme(themeName);
}

function applyTheme(themeName) {
  document.body.classList.remove("theme-arcane", "theme-berserker", "theme-royal", "theme-light", "theme-champion");
  let resolved = themeName || "arcane";
  if (resolved === "champion") resolved = activeProfile === "mark" ? "berserker" : activeProfile === "selene" ? "arcane" : "royal";
  document.body.classList.add("theme-" + resolved);
  const themeMeta = document.querySelector('meta[name="theme-color"]');
  if (themeMeta) {
    const colors = { arcane: "#12091f", berserker: "#21060a", royal: "#1d1604", light: "#f6f1ff" };
    themeMeta.setAttribute("content", colors[resolved] || "#12091f");
  }
}

function haptic(pattern) {
  if (!appSettings.haptics || !navigator.vibrate) return;
  navigator.vibrate(pattern);
}

function playUISound(type = "roll") {
  if (!appSettings.sounds) return;
  try {
    const AudioContext = window.AudioContext || window.webkitAudioContext;
    const ctx = new AudioContext();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    const soundMap = {
      roll: { freq: 180, end: 120, duration: 0.12, wave: "triangle" },
      success: { freq: 560, end: 780, duration: 0.16, wave: "sine" },
      nat20: { freq: 440, end: 1040, duration: 0.28, wave: "sawtooth" },
      nat1: { freq: 180, end: 80, duration: 0.22, wave: "square" }
    };
    const cfg = soundMap[type] || soundMap.roll;
    osc.type = cfg.wave;
    osc.frequency.setValueAtTime(cfg.freq, ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(Math.max(40, cfg.end), ctx.currentTime + cfg.duration);
    gain.gain.setValueAtTime(0.0001, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.06, ctx.currentTime + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + cfg.duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + cfg.duration + 0.03);
  } catch (e) {}
}

function feedbackForRoll(status) {
  if (status === "NAT 20") {
    haptic([100, 50, 100, 50, 200]);
    playUISound("nat20");
    document.body.classList.add("nat20-shake");
    setTimeout(() => document.body.classList.remove("nat20-shake"), 650);
  } else if (status === "NAT 1") {
    haptic([140, 80, 80]);
    playUISound("nat1");
  } else if (status === "SUCCESS") {
    haptic([45, 45, 45]);
    playUISound("success");
  } else {
    haptic(40);
    playUISound("roll");
  }
}

function hideSplashScreen() {
  const splash = document.getElementById("splashScreen");
  if (!splash) return;
  setTimeout(() => {
    splash.classList.add("splash-hidden");
    setTimeout(() => splash.remove(), 450);
  }, 900);
}

function testPolishEffects() {
  const roll = Math.floor(Math.random() * 20) + 1;
  const status = roll === 20 ? "NAT 20" : roll === 1 ? "NAT 1" : roll >= 10 ? "SUCCESS" : "FAILED";
  playRollAnimation(roll, () => {
    feedbackForRoll(status);
    showResultPopup("POLISH TEST", `<div class="popup-result ${status.toLowerCase().replace(/ /g, '-')}"><p><b>Roll:</b> ${roll}</p><h4>${status}</h4></div>`);
  });
}

function setText(id, value) {
  document.getElementById(id).innerText = value;
}

function getActiveProfile() {
  return championProfiles[activeProfile];
}

function loadChampionProfile() {
  activeProfile = document.getElementById("championSelect").value;
  if (appSettings.theme === "champion") applyTheme("champion");
  resetGame();
}

function updateChampionInfo() {
  const profile = getActiveProfile();
  setText("championIcon", profile.icon);
  setText("championPassiveTitle", profile.passiveTitle);
  setText("championPassiveText", profile.passiveText);
  setText("championBasic", profile.basic);
  setText("signatureName", profile.signatureName);
  setText("signatureText", profile.signatureCost + " AP • " + capitalize(profile.signatureAttribute) + " " + profile.signatureDifficulty);
}

function updateDisplay() {
  setText("health", health);
  setText("armor", armor);
  setText("ap", ap);
  for (const attribute in attributes) {
    setText(attribute, attributes[attribute]);
  }
  updateChampionInfo();
}

function clearRoll() {
  const resultBox = document.getElementById("rollResult");
  const formulaBox = document.getElementById("rollFormula");

  resultBox.className = "";
  resultBox.innerText = "Tap an attribute to roll";
  formulaBox.innerText = "d20 + attribute = total";
}

function isBerserkerActive() {
  const profile = getActiveProfile();
  return activeProfile === "mark" && health > 0 && health < Math.ceil(profile.health / 2);
}

function getCurrentMaxAP() {
  const profile = getActiveProfile();
  return profile.ap + (isBerserkerActive() ? 1 : 0);
}

function getRollBreakdown(attribute) {
  const base = attributes[attribute] || 0;
  const bonuses = [];
  if (activeProfile === "mark" && attribute === "might" && isBerserkerActive()) {
    bonuses.push({ source: "Berserker Spirit", amount: 2 });
  }
  const bonusTotal = bonuses.reduce((sum, item) => sum + item.amount, 0);
  return { base, bonuses, bonusTotal, finalBonus: base + bonusTotal };
}

function formatBonusLines(attribute, breakdown) {
  const label = capitalize(attribute);
  const lines = [`<p><b>Base ${label}:</b> +${breakdown.base}</p>`];
  if (breakdown.bonuses.length) {
    lines.push(`<p><b>Bonuses:</b></p>`);
    breakdown.bonuses.forEach(b => lines.push(`<p class="bonus-line">${b.source}: +${b.amount}</p>`));
  } else {
    lines.push(`<p><b>Bonuses:</b> None</p>`);
  }
  lines.push(`<p><b>Final ${label}:</b> +${breakdown.finalBonus}</p>`);
  return lines.join("");
}

function changeHealth(amount) {
  const wasBerserker = isBerserkerActive();
  health += amount;
  if (health < 0) health = 0;
  const nowBerserker = isBerserkerActive();
  if (!wasBerserker && nowBerserker) ap += 1;
  if (wasBerserker && !nowBerserker && ap > getCurrentMaxAP()) ap = getCurrentMaxAP();
  updateDisplay();
}

function changeArmor(amount) {
  armor += amount;
  if (armor < 0) armor = 0;
  setText("armor", armor);
}

function changeAP(amount) {
  ap += amount;
  if (ap < 0) ap = 0;
  setText("ap", ap);
}

function changeAttribute(attribute, amount) {
  attributes[attribute] += amount;
  if (attributes[attribute] < 0) attributes[attribute] = 0;
  setText(attribute, attributes[attribute]);
}

function capitalize(word) {
  return word.charAt(0).toUpperCase() + word.slice(1);
}

function playRollAnimation(finalRoll, afterAnimation) {
  if (!appSettings.diceAnimation) {
    haptic(30);
    playUISound("roll");
    afterAnimation();
    return;
  }

  const overlay = document.getElementById("rollAnimationOverlay");
  const die = document.getElementById("animatedD20");

  if (!overlay || !die) {
    afterAnimation();
    return;
  }

  haptic(35);
  playUISound("roll");
  overlay.classList.remove("open", "roll-critical");
  die.className = "animated-d20";
  die.innerText = "◇";

  requestAnimationFrame(() => {
    overlay.classList.add("open");
    if (finalRoll === 20) overlay.classList.add("roll-critical");
    die.classList.add("rolling", "rolling-v2");

    let ticks = 0;
    const ticker = setInterval(() => {
      ticks++;
      die.innerText = Math.floor(Math.random() * 20) + 1;
      if (ticks >= 18) clearInterval(ticker);
    }, 55);

    setTimeout(() => {
      clearInterval(ticker);
      die.innerText = finalRoll;
      die.classList.remove("rolling", "rolling-v2");
      die.classList.add("landed", "impact-v2");

      setTimeout(() => {
        overlay.classList.remove("open");
        setTimeout(afterAnimation, 120);
      }, finalRoll === 20 ? 820 : 580);
    }, 1120);
  });
}

function showResultPopup(title, bodyHtml) {
  const popup = document.getElementById("resultPopup");
  const titleBox = document.getElementById("popupTitle");
  const bodyBox = document.getElementById("popupBody");
  if (!popup || !titleBox || !bodyBox) return;
  titleBox.innerText = title;
  bodyBox.innerHTML = bodyHtml;
  popup.classList.add("open");
}

function closeResultPopup() {
  const popup = document.getElementById("resultPopup");
  if (popup) popup.classList.remove("open");
}

function getRollStatus(roll, total, difficulty) {
  if (roll === 20) return "NAT 20";
  if (roll === 1) return "NAT 1";
  if (difficulty !== null && total >= difficulty) return "SUCCESS";
  if (difficulty !== null) return "FAILED";
  return "ROLL";
}

function canUseCalculatedFuture() {
  return activeProfile === "selene" && !calculatedFutureUsed;
}

function formatCalculatedFutureControls(result) {
  if (!result || !canUseCalculatedFuture()) return "";
  return `
    <div class="calculated-future-panel">
      <b>Calculated Future</b>
      <p>Once per turn, after a D20 roll, you may increase or decrease the result by 1.</p>
      <div class="future-buttons">
        <button onclick="applyCalculatedFuture(-1)">-1</button>
        <button onclick="applyCalculatedFuture(1)">+1</button>
      </div>
    </div>
  `;
}

function buildRollPopupBody(result) {
  const adjustment = result.adjustment || 0;
  const adjustedTotal = result.total + adjustment;
  const status = getRollStatus(result.roll, adjustedTotal, result.difficulty);
  const adjustmentLine = adjustment ? `<p class="bonus-line"><b>Calculated Future:</b> ${adjustment > 0 ? "+" : ""}${adjustment}</p>` : "";
  const effect = result.isSignature ? getSignatureEffect(result.profile, status) : "";
  const effectBlock = effect ? `<div class="effect-block"><b>Effect:</b><p>${effect}</p></div>` : "";

  return `
    <div class="popup-result ${status.toLowerCase().replace(/ /g, '-')}">
      <p><b>Roll:</b> ${result.roll}</p>
      ${formatBonusLines(result.attribute, result.breakdown)}
      ${adjustmentLine}
      <p class="popup-total"><b>Total:</b> ${adjustedTotal}${result.difficulty !== null ? ` vs ${result.difficulty}` : ""}</p>
      <h4>${status}</h4>
      ${effectBlock}
      ${formatCalculatedFutureControls(result)}
    </div>
  `;
}

function showRollPopup(result) {
  pendingRollResult = result;
  showResultPopup(result.title, buildRollPopupBody(result));
}

function applyCalculatedFuture(delta) {
  if (!pendingRollResult || !canUseCalculatedFuture()) return;
  pendingRollResult.adjustment = delta;
  calculatedFutureUsed = true;
  showResultPopup(pendingRollResult.title, buildRollPopupBody(pendingRollResult));
  addRollHistory(`Calculated Future ${delta > 0 ? "+" : ""}${delta} applied to ${pendingRollResult.title}`);
}

function rollAttribute(attribute, difficulty = null, label = null) {
  const roll = Math.floor(Math.random() * 20) + 1;
  const breakdown = getRollBreakdown(attribute);
  const total = roll + breakdown.finalBonus;
  const name = label || capitalize(attribute) + " Roll";
  const status = getRollStatus(roll, total, difficulty);

  const result = {
    title: name.toUpperCase(),
    roll,
    attribute,
    breakdown,
    total,
    difficulty,
    status,
    isSignature: false,
    profile: null,
    adjustment: 0
  };

  playRollAnimation(roll, () => { feedbackForRoll(status); showRollPopup(result); });
  addRollHistory(`${name}: ${roll} + ${breakdown.finalBonus} = ${total}${difficulty ? " vs " + difficulty : ""}`);
}

function getSignatureEffect(profile, status) {
  const name = profile.signatureName;
  if (status === "FAILED") return "";

  if (activeProfile === "selene") {
    if (status === "NAT 1") return profile.signatureNat1 || "Opponent draws 1 card.";
    if (status === "NAT 20") return profile.signatureNat20 || "Draw 2 cards.";
    return profile.signatureSuccess || "Draw 1 card.";
  }

  if (activeProfile === "mark") {
    if (status === "NAT 1") return "Take 2 damage.";
    if (status === "NAT 20") return "Make 3 Basic Attacks. Gain +1 AP.";
    return "Make 2 Basic Attacks. The second attack gains +1 damage.";
  }

  if (status === "NAT 1") return "Exhaust 1 AP.";
  if (status === "NAT 20") return `${name} resolves with its enhanced Nat 20 effect.`;
  return `${name} resolves successfully.`;
}

function applySignatureEffect(profile, status) {
  if (status === "FAILED") return;

  if (activeProfile === "mark") {
    if (status === "NAT 1") return;
    if (status === "NAT 20") ap += 1;
  }

  // Selene's Command Reality changes card draw only.
  // The app displays the correct draw effect, but does not change AP.
}

function rollSignature() {
  const profile = getActiveProfile();
  const maxAP = getCurrentMaxAP();

  if (ap < profile.signatureCost) {
    showResultPopup(profile.signatureName.toUpperCase(), `
      <div class="popup-result failed">
        <h4>NOT ENOUGH AP</h4>
        <p><b>Current AP:</b> ${ap}</p>
        <p><b>Needed:</b> ${profile.signatureCost}</p>
        <p><b>Current Max AP:</b> ${maxAP}</p>
      </div>
    `);
    return;
  }

  ap -= profile.signatureCost;

  const attribute = profile.signatureAttribute;
  const roll = Math.floor(Math.random() * 20) + 1;
  const breakdown = getRollBreakdown(attribute);
  const total = roll + breakdown.finalBonus;
  const status = getRollStatus(roll, total, profile.signatureDifficulty);

  applySignatureEffect(profile, status);
  updateDisplay();

  const result = {
    title: profile.signatureName.toUpperCase(),
    roll,
    attribute,
    breakdown,
    total,
    difficulty: profile.signatureDifficulty,
    status,
    isSignature: true,
    profile,
    adjustment: 0
  };

  playRollAnimation(roll, () => { feedbackForRoll(status); showRollPopup(result); });
  addRollHistory(`${profile.signatureName}: ${roll} + ${breakdown.finalBonus} = ${total} vs ${profile.signatureDifficulty}`);
}

function addRollHistory(entry) {
  rollHistory.unshift(entry);
  rollHistory = rollHistory.slice(0, 3);
  document.getElementById("rollHistory").innerHTML = rollHistory.join("<br>");
}

function refreshAP() {
  calculatedFutureUsed = false;
  pendingRollResult = null;
  ap = getCurrentMaxAP();
  updateDisplay();
}

function nextTurn() {
  refreshAP();
}

function resetGame() {
  const profile = getActiveProfile();

  health = profile.health;
  armor = profile.armor;
  ap = profile.ap;
  startingAP = profile.ap;
  attributes = { ...profile.attributes };
  rollHistory = [];
  calculatedFutureUsed = false;
  pendingRollResult = null;

  updateDisplay();
  clearRoll();
  setText("rollHistory", "No rolls yet.");
}

function newGame() {
  resetGame();
}

function toggleMenu(event){
  if (event) event.stopPropagation();
  const menu = document.getElementById("menuDropdown");
  const isOpen = menu.classList.contains("menu-open") || menu.style.display === "block";
  menu.classList.toggle("menu-open", !isOpen);
  menu.style.display = isOpen ? "none" : "block";
}

function closeMenu(){
  const menu = document.getElementById("menuDropdown");
  if (!menu) return;
  menu.classList.remove("menu-open");
  menu.style.display = "none";
}

function showOnly(pageId){
  ["trackerPage", "rulesPage", "cardDatabasePage", "championLibraryPage", "diceTrayPage", "deckBuilderPage", "balanceSimulatorPage", "soloAIPage", "campaignPage", "settingsPage", "patchNotesPage"].forEach(id => {
    const page = document.getElementById(id);
    if (!page) return;
    page.style.display = id === pageId ? "block" : "none";
  });
  closeMenu();
}

function showTracker(){
  showOnly("trackerPage");
}

function showRules(){
  showOnly("rulesPage");
}

function showCardDatabase(){ showOnly("cardDatabasePage"); renderCardDatabase(); }
function showChampionLibrary(){ showOnly("championLibraryPage"); renderChampionLibrary(); }
function showDiceTray(){ showOnly("diceTrayPage"); }
function showDeckBuilder(){ showOnly("deckBuilderPage"); renderDeckBuilder(); }
function showOpeningHandTester(){ showDeckBuilder(); }
function showBalanceSimulator(){ showOnly("balanceSimulatorPage"); populateSimCards(); }
function showSoloAI(){ showOnly("soloAIPage"); }
function showCampaign(){
  showOnly("campaignPage");
  updateCampaignDisplay();
}
function showSettings(){ showOnly("settingsPage"); syncSettingsUI(); }
function showPatchNotes(){ showOnly("patchNotesPage"); }


/* =========================
   Restored Companion App Features
   ========================= */
const cardDatabase = [{"name": "Arcane Surge", "type": "Signature Technique", "cost": "1-2 AP", "attribute": "Focus", "text": "Focus Signature Ability support card."}, {"name": "Arcane Calculation", "type": "Signature Technique", "cost": "1-2 AP", "attribute": "Focus", "text": "Focus Signature Ability support card."}, {"name": "Foresight Mastery", "type": "Signature Technique", "cost": "1-2 AP", "attribute": "Focus", "text": "Focus Signature Ability support card."}, {"name": "Berserker Rampage", "type": "Signature Technique", "cost": "1-3 AP", "attribute": "Might", "text": "Might Signature Ability support card."}, {"name": "Titan Strike", "type": "Signature Technique", "cost": "1-3 AP", "attribute": "Might", "text": "Might Signature Ability support card."}, {"name": "Unbreakable Will", "type": "Signature Technique", "cost": "1-3 AP", "attribute": "Might", "text": "Might Signature Ability support card."}, {"name": "Archmage’s Staff", "type": "Weapon", "cost": "2-5 AP", "attribute": "Focus", "text": "Focus weapon."}, {"name": "Spellweaver Wand", "type": "Weapon", "cost": "2-5 AP", "attribute": "Focus", "text": "Focus weapon."}, {"name": "Runebound Blade", "type": "Weapon", "cost": "2-5 AP", "attribute": "Focus", "text": "Focus weapon."}, {"name": "Arcane Dagger", "type": "Weapon", "cost": "2-5 AP", "attribute": "Focus", "text": "Focus weapon."}, {"name": "Bloodfang Blade", "type": "Weapon", "cost": "2-5 AP", "attribute": "Might", "text": "Might weapon."}, {"name": "Titan Hammer", "type": "Weapon", "cost": "2-5 AP", "attribute": "Might", "text": "Might weapon."}, {"name": "Warrior’s Gauntlets", "type": "Weapon", "cost": "2-5 AP", "attribute": "Might", "text": "Might weapon."}, {"name": "Champion’s Greatblade", "type": "Weapon", "cost": "2-5 AP", "attribute": "Might", "text": "Might weapon."}, {"name": "Guardian Plate", "type": "Armor", "cost": "3-6 AP", "attribute": "Armor", "text": "Armor equipment."}, {"name": "Mage Barrier Cloak", "type": "Armor", "cost": "3-6 AP", "attribute": "Armor", "text": "Armor equipment."}, {"name": "Berserker Armor", "type": "Armor", "cost": "3-6 AP", "attribute": "Armor", "text": "Armor equipment."}, {"name": "Royal Mantle", "type": "Armor", "cost": "3-6 AP", "attribute": "Armor", "text": "Armor equipment."}, {"name": "Immortal Aegis", "type": "Armor", "cost": "3-6 AP", "attribute": "Armor", "text": "Armor equipment."}, {"name": "Third Eye", "type": "Relic", "cost": "2-6 AP", "attribute": "Relic", "text": "Relic equipment."}, {"name": "Archmage’s Tome", "type": "Relic", "cost": "2-6 AP", "attribute": "Relic", "text": "Relic equipment."}, {"name": "Probability Engine", "type": "Relic", "cost": "2-6 AP", "attribute": "Relic", "text": "Relic equipment."}, {"name": "Mindblade Crystal", "type": "Relic", "cost": "2-6 AP", "attribute": "Relic", "text": "Relic equipment."}, {"name": "Echo Crystal", "type": "Relic", "cost": "2-6 AP", "attribute": "Relic", "text": "Relic equipment."}, {"name": "Warrior’s Banner", "type": "Relic", "cost": "2-6 AP", "attribute": "Relic", "text": "Relic equipment."}, {"name": "Chrono Orb", "type": "Relic", "cost": "2-6 AP", "attribute": "Relic", "text": "Relic equipment."}, {"name": "Crown of Command", "type": "Relic", "cost": "2-6 AP", "attribute": "Relic", "text": "Relic equipment."}, {"name": "Soul Core", "type": "Relic", "cost": "2-6 AP", "attribute": "Relic", "text": "Relic equipment."}, {"name": "Inspiring Bard", "type": "Ally", "cost": "1-6 AP", "attribute": "Ally", "text": "Ally support card."}, {"name": "Royal Advisor", "type": "Ally", "cost": "1-6 AP", "attribute": "Ally", "text": "Ally support card."}, {"name": "Scout", "type": "Ally", "cost": "1-6 AP", "attribute": "Ally", "text": "Ally support card."}, {"name": "Oracle", "type": "Ally", "cost": "1-6 AP", "attribute": "Ally", "text": "Ally support card."}, {"name": "Time Mage", "type": "Ally", "cost": "1-6 AP", "attribute": "Ally", "text": "Ally support card."}, {"name": "Shield Guardian", "type": "Ally", "cost": "1-6 AP", "attribute": "Ally", "text": "Ally support card."}, {"name": "Battle Squire", "type": "Ally", "cost": "1-6 AP", "attribute": "Ally", "text": "Ally support card."}, {"name": "Arcane Apprentice", "type": "Ally", "cost": "1-6 AP", "attribute": "Ally", "text": "Ally support card."}, {"name": "Banner Captain", "type": "Ally", "cost": "1-6 AP", "attribute": "Ally", "text": "Ally support card."}, {"name": "Iron Defender", "type": "Ally", "cost": "1-6 AP", "attribute": "Ally", "text": "Ally support card."}, {"name": "Shadow Duelist", "type": "Ally", "cost": "1-6 AP", "attribute": "Ally", "text": "Ally support card."}, {"name": "War Priest", "type": "Ally", "cost": "1-6 AP", "attribute": "Ally", "text": "Ally support card."}, {"name": "Rune Engineer", "type": "Ally", "cost": "1-6 AP", "attribute": "Ally", "text": "Ally support card."}, {"name": "Spell Knight", "type": "Ally", "cost": "1-6 AP", "attribute": "Ally", "text": "Ally support card."}, {"name": "Royal Commander", "type": "Ally", "cost": "1-6 AP", "attribute": "Ally", "text": "Ally support card."}, {"name": "Energy Familiar", "type": "Ally", "cost": "1-6 AP", "attribute": "Ally", "text": "Ally support card."}, {"name": "Time Keeper", "type": "Ally", "cost": "1-6 AP", "attribute": "Ally", "text": "Ally support card."}, {"name": "Relic Hunter", "type": "Ally", "cost": "1-6 AP", "attribute": "Ally", "text": "Ally support card."}, {"name": "Veteran Trainer", "type": "Ally", "cost": "1-6 AP", "attribute": "Ally", "text": "Ally support card."}, {"name": "Final Guardian", "type": "Ally", "cost": "1-6 AP", "attribute": "Ally", "text": "Ally support card."}, {"name": "Mental Overload", "type": "Technique", "cost": "1-2 AP", "attribute": "Focus", "text": "Focus technique."}, {"name": "Perfect Calculation", "type": "Technique", "cost": "1-2 AP", "attribute": "Focus", "text": "Focus technique."}, {"name": "Arcane Recovery", "type": "Technique", "cost": "1-2 AP", "attribute": "Focus", "text": "Focus technique."}, {"name": "Reality Shift", "type": "Technique", "cost": "1-2 AP", "attribute": "Focus", "text": "Focus technique."}, {"name": "Focused Strike", "type": "Technique", "cost": "1-2 AP", "attribute": "Focus", "text": "Focus technique."}, {"name": "Power Strike", "type": "Technique", "cost": "1-3 AP", "attribute": "Might", "text": "Might technique."}, {"name": "Crushing Blow", "type": "Technique", "cost": "1-3 AP", "attribute": "Might", "text": "Might technique."}, {"name": "Battle Rush", "type": "Technique", "cost": "1-3 AP", "attribute": "Might", "text": "Might technique."}, {"name": "Adrenaline Surge", "type": "Technique", "cost": "1-3 AP", "attribute": "Might", "text": "Might technique."}, {"name": "Heroic Slam", "type": "Technique", "cost": "1-3 AP", "attribute": "Might", "text": "Might technique."}, {"name": "Quick Recovery", "type": "Technique", "cost": "1-3 AP", "attribute": "Universal", "text": "Universal technique."}, {"name": "Second Wind", "type": "Technique", "cost": "1-3 AP", "attribute": "Universal", "text": "Universal technique."}, {"name": "Prepared Strike", "type": "Technique", "cost": "1-3 AP", "attribute": "Universal", "text": "Universal technique."}, {"name": "Combat Training", "type": "Technique", "cost": "1-3 AP", "attribute": "Universal", "text": "Universal technique."}, {"name": "Tactical Advantage", "type": "Technique", "cost": "1-3 AP", "attribute": "Universal", "text": "Universal technique."}, {"name": "Emergency Guard", "type": "Technique", "cost": "1-3 AP", "attribute": "Universal", "text": "Universal technique."}, {"name": "Resource Surge", "type": "Technique", "cost": "1-3 AP", "attribute": "Universal", "text": "Universal technique."}, {"name": "Opening Move", "type": "Technique", "cost": "1-3 AP", "attribute": "Universal", "text": "Universal technique."}, {"name": "Champion’s Resolve", "type": "Technique", "cost": "1-3 AP", "attribute": "Universal", "text": "Universal technique."}, {"name": "Final Stand", "type": "Technique", "cost": "1-3 AP", "attribute": "Universal", "text": "Universal technique."}, {"name": "Counter Move", "type": "Reaction", "cost": "1-3 AP", "attribute": "Reaction", "text": "Reaction card playable during response windows."}, {"name": "Guard Stance", "type": "Reaction", "cost": "1-3 AP", "attribute": "Reaction", "text": "Reaction card playable during response windows."}, {"name": "Last Second Dodge", "type": "Reaction", "cost": "1-3 AP", "attribute": "Reaction", "text": "Reaction card playable during response windows."}, {"name": "Interrupt Technique", "type": "Reaction", "cost": "1-3 AP", "attribute": "Reaction", "text": "Reaction card playable during response windows."}, {"name": "Protective Barrier", "type": "Reaction", "cost": "1-3 AP", "attribute": "Reaction", "text": "Reaction card playable during response windows."}, {"name": "Perfect Counter", "type": "Reaction", "cost": "1-3 AP", "attribute": "Reaction", "text": "Reaction card playable during response windows."}, {"name": "Reality Break", "type": "Reaction", "cost": "1-3 AP", "attribute": "Reaction", "text": "Reaction card playable during response windows."}];
let currentDeck = JSON.parse(localStorage.getItem("cuDeck") || "{}");
let soloAI = {active:false, hp:0, ap:0, turn:0, opponent:"mark", log:[]};

function renderCardDatabase() {
  const list = document.getElementById("cardDatabaseList"); if (!list) return;
  const q = (document.getElementById("cardSearch")?.value || "").toLowerCase();
  const type = document.getElementById("cardTypeFilter")?.value || "all";
  const matches = cardDatabase.filter(c => (type === "all" || c.type === type) && (`${c.name} ${c.type} ${c.attribute} ${c.text}`.toLowerCase().includes(q)));
  list.innerHTML = matches.map(c => `<article class="feature-card"><div class="card-topline"><span>${c.cost}</span><b>${c.type}</b></div><h3>${c.name}</h3><small>${c.attribute}</small><p>${c.text}</p></article>`).join("") || "No cards found.";
}

function renderChampionLibrary() {
  const box = document.getElementById("championLibraryList"); if (!box) return;
  box.innerHTML = Object.entries(championProfiles).map(([key,c]) => `<article class="feature-card"><h3>${c.icon} ${c.name}</h3><small>${c.signatureName} • ${capitalize(c.signatureAttribute)} ${c.signatureDifficulty}</small><p><b>${c.passiveTitle}</b><br>${c.passiveText}</p><button onclick="activeProfile='${key}';document.getElementById('championSelect').value='${key}';resetGame();showTracker();">Load Champion</button></article>`).join("");
}

function rollTrayDie(sides) {
  const r = Math.floor(Math.random()*sides)+1;
  const finish = () => {
    setText("diceTrayResult", `D${sides}: ${r}`);
    setText("diceTrayFormula", `Rolled 1d${sides}`);
  };
  if (sides === 20) playRollAnimation(r, finish);
  else finish();
}
function rollTrayAttribute() {
  const a = document.getElementById("trayAttr").value;
  const d = Number(document.getElementById("trayDifficulty").value || 0);
  const roll = Math.floor(Math.random()*20)+1;
  const b = getRollBreakdown(a).finalBonus;
  const total = roll+b;
  playRollAnimation(roll, () => {
    setText("diceTrayResult", `${capitalize(a)} Total: ${total}`);
    setText("diceTrayFormula", `d20 ${roll} + ${b}${d ? ' vs '+d : ''}`);
  });
}

function saveDeck() { localStorage.setItem("cuDeck", JSON.stringify(currentDeck)); }
function deckSize() { return Object.values(currentDeck).reduce((a,b)=>a+b,0); }
function addDeckCard(name) { if(deckSize()>=50) return; currentDeck[name]=(currentDeck[name]||0)+1; saveDeck(); renderDeckBuilder(); }
function removeDeckCard(name) { if(!currentDeck[name]) return; currentDeck[name]--; if(currentDeck[name]<=0) delete currentDeck[name]; saveDeck(); renderDeckBuilder(); }
function clearDeck() { currentDeck={}; saveDeck(); renderDeckBuilder(); }
function expandedDeck() { return Object.entries(currentDeck).flatMap(([name,count])=>Array(count).fill(cardDatabase.find(c=>c.name===name)).filter(Boolean)); }
function renderDeckBuilder() {
  const pool=document.getElementById("builderPool"), list=document.getElementById("currentDeckList"); if(!pool||!list) return;
  document.getElementById("deckCount").innerText = `${deckSize()} / 50`;
  document.getElementById("deckStatus").innerText = deckSize()===50 ? "Deck ready." : `${50-deckSize()} cards needed.`;
  pool.innerHTML = cardDatabase.map(c=>`<article class="builder-row"><div><b>${c.name}</b><small>${c.type} • ${c.cost}</small></div><button onclick="addDeckCard('${c.name.replace(/'/g,"\'")}')">+</button></article>`).join("");
  list.innerHTML = Object.entries(currentDeck).map(([name,count])=>`<article class="builder-row"><div><b>${name}</b><small>${count} copies</small></div><button onclick="removeDeckCard('${name.replace(/'/g,"\'")}')">−</button></article>`).join("") || "No cards added.";
}
function drawOpeningHand() {
  const box=document.getElementById("openingHandResult"); if(!box) return;
  const deck=expandedDeck(); if(deck.length<5) { box.innerHTML="Add at least 5 cards in Deck Builder."; return; }
  const hand=[...deck].sort(()=>Math.random()-.5).slice(0,5);
  box.innerHTML=hand.map(c=>`<article class="feature-card"><h3>${c.name}</h3><small>${c.type} • ${c.cost}</small><p>${c.text}</p></article>`).join("");
}

function populateSimCards() {
  const s=document.getElementById("simCardSelect"); if(!s) return;
  s.innerHTML = cardDatabase.map(c=>`<option>${c.name}</option>`).join("");
}
function loadSimCard() {}
function runBalanceSimulation() {
  const runs=Number(document.getElementById("simRuns")?.value||1000), bonus=Number(document.getElementById("simBonus")?.value||5), diff=Number(document.getElementById("simDifficulty")?.value||14);
  let success=0,n20=0,n1=0;
  for(let i=0;i<runs;i++){ const r=Math.floor(Math.random()*20)+1; if(r===20)n20++; if(r===1)n1++; if(r===20 || (r!==1 && r+bonus>=diff))success++; }
  const pct=n=>((n/runs)*100).toFixed(1)+"%";
  document.getElementById("simResults").innerHTML=`<article class="sim-card"><b>${pct(success)}</b><span>Success</span></article><article class="sim-card"><b>${pct(n20)}</b><span>Nat 20</span></article><article class="sim-card"><b>${pct(n1)}</b><span>Nat 1</span></article>`;
}

function startSoloAI() {
  const key=document.getElementById("aiOpponent").value; const p=championProfiles[key];
  soloAI={active:true,hp:p.health,ap:p.ap,turn:0,opponent:key,log:[`Started match against ${p.name} AI.`]}; renderSoloAI();
}
function resetSoloAI() { soloAI={active:false,hp:0,ap:0,turn:0,opponent:"mark",log:[]}; renderSoloAI(); }
function runSoloAITurn() {
  if(!soloAI.active) startSoloAI(); const p=championProfiles[soloAI.opponent]; soloAI.turn++; soloAI.ap=p.ap;
  const damage = document.getElementById("aiDifficulty").value === "Champion" ? 2 : 1;
  health=Math.max(0,health-damage); updateDisplay();
  soloAI.log.unshift(`Turn ${soloAI.turn}: ${p.name} AI attacks for ${damage}.`); renderSoloAI();
}
function renderSoloAI() {
  const p=championProfiles[soloAI.opponent]||championProfiles.mark;
  setText("aiTitle", `${p.icon} ${p.name} AI`); setText("aiHP", soloAI.active?soloAI.hp:"—"); setText("aiAP", soloAI.active?soloAI.ap:"—"); setText("aiTurn", soloAI.turn||0);
  const log=document.getElementById("aiLog"); if(log) log.innerHTML=(soloAI.log||[]).map(x=>`<div>${x}</div>`).join("")||"No AI actions yet.";
}

/* =========================
   Campaign Mode
   3 Waves + Boss Room
   ========================= */
const campaignNames = {
  aggressive: ["Iron Raider", "Crimson Duelist", "Ragebound Knight"],
  defensive: ["Stone Guard", "Shield Warden", "Aegis Sentinel"],
  control: ["Arcane Shade", "Mindbinder", "Chrono Adept"],
  boss: ["Void Titan", "Crownless King", "Abyss Dragon"]
};

const campaignTraits = {
  aggressive: ["Aggressive: Basic attacks deal +1 damage.", "Pressure: Attacks more often when ahead.", "Bloodlust: Deals +1 damage below half Health."],
  defensive: ["Defensive: Starts with bonus Armor.", "Guardian: Reduces first damage each turn by 1.", "Fortified: Gains Armor after attacking."],
  control: ["Control: First roll each turn gains +1.", "Disruption: May reduce your AP by 1.", "Focus: Signature-style attacks roll with a bonus."],
  boss: ["Boss Passive: Every third turn, unleashes a heavy attack.", "Boss Passive: Reduces the first damage each turn by 1.", "Boss Passive: Gains +1 AP when below half Health."]
};

let campaign = {
  active: false,
  room: 0,
  bossUnlocked: false,
  playerHP: 0,
  enemy: null,
  log: [],
  enemyTurn: 0
};

function pickRandom(list) {
  return list[Math.floor(Math.random() * list.length)];
}

function getCampaignChampionProfile() {
  const selected = document.getElementById("campaignChampion")?.value || "current";
  if (selected === "current") return getActiveProfile();
  return championProfiles[selected] || getActiveProfile();
}

function generateCampaignEnemy(room) {
  const isBoss = room === 4;
  const type = isBoss ? "boss" : pickRandom(["aggressive", "defensive", "control"]);
  const waveScale = [0, 0.7, 0.9, 1.1, 1.5][room];
  const baseHP = isBoss ? 34 : Math.round(12 + room * 3 + waveScale * 2);
  const apValue = isBoss ? 5 : Math.min(4, 1 + room);
  const armorValue = type === "defensive" ? room + 1 : isBoss ? 3 : room - 1;

  return {
    type,
    isBoss,
    name: pickRandom(campaignNames[type]),
    icon: isBoss ? "👑" : type === "aggressive" ? "⚔" : type === "defensive" ? "🛡" : "🔮",
    maxHP: baseHP,
    hp: baseHP,
    ap: apValue,
    armor: Math.max(0, armorValue),
    bonus: isBoss ? 4 : room,
    trait: pickRandom(campaignTraits[type])
  };
}

function startCampaign() {
  const profile = getCampaignChampionProfile();
  campaign = {
    active: true,
    room: 1,
    bossUnlocked: false,
    playerHP: profile.health,
    enemy: generateCampaignEnemy(1),
    log: [],
    enemyTurn: 0
  };
  addCampaignLog(`Campaign started with ${profile.name}. Wave 1 generated.`);
  updateCampaignDisplay();
}

function addCampaignLog(message) {
  campaign.log.unshift(message);
  campaign.log = campaign.log.slice(0, 12);
  const box = document.getElementById("campaignLog");
  if (box) box.innerHTML = campaign.log.map(line => `<div>${line}</div>`).join("");
}

function updateCampaignDisplay() {
  const enemy = campaign.enemy;
  const roomLabel = !campaign.active ? "—" : campaign.room < 4 ? `Wave ${campaign.room}` : "Boss Room";
  setText("campaignProgress", !campaign.active ? "Not Started" : campaign.room < 4 ? `${campaign.room}/3 Waves` : "Boss Fight");
  setText("campaignRoom", roomLabel);
  setText("campaignPlayerHP", campaign.active ? campaign.playerHP : "—");
  setText("campaignEnemyHP", enemy ? `${enemy.hp}/${enemy.maxHP}` : "—");
  setText("campaignEnemyIcon", enemy ? enemy.icon : "?");
  setText("campaignEnemyName", enemy ? enemy.name : "No Enemy Generated");
  setText("campaignEnemyTrait", enemy ? enemy.trait : "Start a campaign to generate Wave 1.");
  setText("campaignEnemyStats", enemy ? `AP ${enemy.ap} • Armor ${enemy.armor} • Roll Bonus +${enemy.bonus}` : "Balanced scaling keeps waves beatable and boss room challenging.");
}

function campaignDamageEnemy(amount) {
  if (!campaign.active || !campaign.enemy) return;
  const enemy = campaign.enemy;
  let damage = amount;
  if (enemy.armor > 0) {
    const blocked = Math.min(enemy.armor, damage);
    enemy.armor -= blocked;
    damage -= blocked;
  }
  enemy.hp = Math.max(0, enemy.hp - damage);
  updateCampaignDisplay();
  if (enemy.hp <= 0) {
    addCampaignLog(`${enemy.name} defeated. ${campaign.room < 4 ? "Advance to the next room." : "Boss defeated — campaign cleared!"}`);
  }
}

function campaignPlayerAttack() {
  if (!campaign.active || !campaign.enemy) return;
  campaignDamageEnemy(2);
  addCampaignLog(`You used Basic Attack for 2 damage.`);
}

function campaignPlayerSignature() {
  if (!campaign.active || !campaign.enemy) return;
  const profile = getCampaignChampionProfile();
  const roll = Math.floor(Math.random() * 20) + 1;
  const bonus = attributes[profile.signatureAttribute] || profile.attributes[profile.signatureAttribute] || 0;
  const total = roll + bonus;

  if (roll === 20) {
    campaignDamageEnemy(6);
    addCampaignLog(`NAT 20! ${profile.signatureName}: ${roll} + ${bonus} = ${total}. Deal 6 damage.`);
  } else if (roll === 1) {
    addCampaignLog(`NAT 1! ${profile.signatureName} failed.`);
  } else if (total >= profile.signatureDifficulty) {
    campaignDamageEnemy(4);
    addCampaignLog(`${profile.signatureName} succeeded: ${roll} + ${bonus} = ${total}. Deal 4 damage.`);
  } else {
    addCampaignLog(`${profile.signatureName} failed: ${roll} + ${bonus} = ${total}.`);
  }
}

function campaignEnemyTurn() {
  if (!campaign.active || !campaign.enemy || campaign.enemy.hp <= 0) return;
  const enemy = campaign.enemy;
  campaign.enemyTurn++;
  let damage = enemy.type === "aggressive" ? 3 : enemy.type === "control" ? 2 : 1;
  if (enemy.isBoss) damage = campaign.enemyTurn % 3 === 0 ? 6 : 3;
  if (enemy.type === "defensive") enemy.armor += 1;
  if (enemy.type === "control" && Math.random() < 0.35) damage += 1;
  campaign.playerHP = Math.max(0, campaign.playerHP - damage);
  addCampaignLog(`${enemy.name} attacks for ${damage}. Your campaign HP is now ${campaign.playerHP}.`);
  if (campaign.playerHP <= 0) addCampaignLog("Campaign failed. Reset and try again.");
  updateCampaignDisplay();
}

function advanceCampaignRoom() {
  if (!campaign.active) return;
  if (!campaign.enemy || campaign.enemy.hp > 0) {
    addCampaignLog("Defeat the current enemy before advancing.");
    return;
  }
  if (campaign.room < 3) {
    campaign.room++;
    campaign.enemy = generateCampaignEnemy(campaign.room);
    campaign.enemyTurn = 0;
    campaign.playerHP += 3;
    addCampaignLog(`Wave ${campaign.room} begins. You recover 3 HP.`);
  } else if (campaign.room === 3) {
    campaign.room = 4;
    campaign.bossUnlocked = true;
    campaign.enemy = generateCampaignEnemy(4);
    campaign.enemyTurn = 0;
    campaign.playerHP += 5;
    addCampaignLog("Boss Room unlocked. You recover 5 HP before the challenge.");
  } else {
    addCampaignLog("Campaign already cleared. Start a new campaign to play again.");
  }
  updateCampaignDisplay();
}

document.addEventListener("click", function(event) {
  const menuWrapper = document.querySelector(".menu-wrapper");
  if (menuWrapper && !menuWrapper.contains(event.target)) closeMenu();
});

document.addEventListener("touchstart", function(event) {
  const menuWrapper = document.querySelector(".menu-wrapper");
  if (menuWrapper && !menuWrapper.contains(event.target)) closeMenu();
}, { passive: true });


/* Native App Feel Upgrade */
let lastTouchEndTime = 0;

document.addEventListener("touchend", function(event) {
  const now = Date.now();
  if (now - lastTouchEndTime <= 320) {
    event.preventDefault();
  }
  lastTouchEndTime = now;
}, { passive: false });

document.addEventListener("gesturestart", function(event) {
  event.preventDefault();
});

function installTouchPressEffects() {
  const selector = "button, .attribute-row, .signature-card, .database-card, .builder-row, .reset-panel";
  document.querySelectorAll(selector).forEach(element => {
    if (element.dataset.pressReady === "true") return;
    element.dataset.pressReady = "true";
    element.addEventListener("pointerdown", () => element.classList.add("is-pressing"), { passive: true });
    element.addEventListener("pointerup", () => element.classList.remove("is-pressing"), { passive: true });
    element.addEventListener("pointercancel", () => element.classList.remove("is-pressing"), { passive: true });
    element.addEventListener("pointerleave", () => element.classList.remove("is-pressing"), { passive: true });
  });
}

function pulseButtonFeedback(target) {
  if (!target || !target.classList) return;
  target.classList.add("is-pressing");
  setTimeout(() => target.classList.remove("is-pressing"), 140);
}

document.addEventListener("click", function(event) {
  const target = event.target.closest("button, .attribute-row, .signature-card, .database-card, .builder-row, .reset-panel");
  pulseButtonFeedback(target);
});

const nativePolishObserver = new MutationObserver(() => installTouchPressEffects());
nativePolishObserver.observe(document.documentElement, { childList: true, subtree: true });

window.onload = function() {
  loadAppSettings();
  document.getElementById("championSelect").value = activeProfile;
  syncSettingsUI();
  resetGame();
  updateCampaignDisplay();
  installTouchPressEffects();

  // Startup route lock: the installed PWA should open only to Tracker.
  // Other pages remain available from the menu, but are hidden on initial load.
  showTracker();

  hideSplashScreen();
};
