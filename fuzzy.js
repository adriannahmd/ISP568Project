// Fuzzy logic: membership functions, rules and defuzzification

function trimf(x, a, b, c) {
  if (x <= a || x >= c) return 0;
  if (x === b) return 1;
  return x < b ? (x - a) / (b - a) : (c - x) / (c - b);
}

function trapmf(x, a, b, c, d) {
  if (x <= a || x >= d) return 0;
  if (x >= b && x <= c) return 1;
  return x < b ? (x - a) / (b - a) : (d - x) / (d - c);
}

// Mamdani output: clip each set (min), combine (max), defuzzify (centroid)
function defuzzifyAggression(rules) {
  const strength = term => Math.max(0, ...rules.filter(r => r.text.endsWith('Aggression=' + term)).map(r => r.w));
  const fired = { Dormant: strength('Dormant'), Agitated: strength('Agitated'), Hunting: strength('Hunting') };
  let num = 0, den = 0;
  for (let x = 0; x <= 100; x++) {
    const mu = Math.max(
      Math.min(fired.Dormant, trapmf(x, -1, 0, 20, 40)),
      Math.min(fired.Agitated, trimf(x, 30, 50, 70)),
      Math.min(fired.Hunting, trapmf(x, 60, 80, 100, 101))
    );
    num += x * mu;
    den += mu;
  }
  const crisp = den > 0 ? num / den : 0;
  const label = crisp >= 65 ? 'Hunting' : crisp >= 35 ? 'Agitated' : 'Dormant';
  return { fired, num, den, crisp, label };
}

function computeFuzzyState({ sanity, currentTemp, currentEMF, currentOrbs, flowerHealth }) {
  const muSanity = {
    low: trapmf(sanity, -1, 0, 25, 45),
    mod: trimf(sanity, 30, 55, 80),
    high: trapmf(sanity, 65, 85, 100, 101)
  };
  const muTemp = {
    cold: trapmf(currentTemp, -15, -10, 0, 6),
    warm: trimf(currentTemp, 3, 15, 24),
    hot: trapmf(currentTemp, 21, 26, 35, 40)
  };
  const muEMF = {
    low: trapmf(currentEMF, -1, 0, 1.8, 2.6),
    med: trimf(currentEMF, 2.0, 3.1, 4.1),
    high: trapmf(currentEMF, 3.6, 4.3, 5.5, 6.0)
  };
  const muOrbs = {
    absent: trapmf(currentOrbs, -0.1, 0, 0.14, 0.28),
    faint: trimf(currentOrbs, 0.22, 0.48, 0.74),
    clear: trapmf(currentOrbs, 0.68, 0.84, 1.0, 1.1)
  };
  const muFlower = {
    withered: trapmf(flowerHealth, -1, 0, 22, 42),
    wilting: trimf(flowerHealth, 28, 52, 76),
    live: trapmf(flowerHealth, 62, 82, 100, 101)
  };

  const rules = [
    { id: 'R1', text: 'IF Sanity=Low AND EMF=High THEN Aggression=Hunting', w: Math.min(muSanity.low, muEMF.high) },
    { id: 'R2', text: 'IF Sanity=Low AND Temp=Cold THEN Aggression=Hunting', w: Math.min(muSanity.low, muTemp.cold) },
    { id: 'R3', text: 'IF Sanity=Mod AND EMF=High THEN Aggression=Agitated', w: Math.min(muSanity.mod, muEMF.high) },
    { id: 'R4', text: 'IF Sanity=High AND EMF=Low THEN Aggression=Dormant', w: Math.min(muSanity.high, muEMF.low) },
    { id: 'R5', text: 'IF Temp=Cold AND Orbs=Clear AND Flower=Withered THEN Vex', w: Math.min(muTemp.cold, muOrbs.clear, muFlower.withered) },
    { id: 'R6', text: 'IF EMF=High AND Temp=Cold AND Flower=Live THEN Demon', w: Math.min(muEMF.high, muTemp.cold, muFlower.live) },
    { id: 'R7', text: 'IF EMF=High AND Orbs=Clear AND Temp=Warm THEN Nightmare', w: Math.min(muEMF.high, muOrbs.clear, muTemp.warm) },
    { id: 'R8', text: 'IF Temp=Cold AND Orbs=Clear AND Flower=Live THEN Banshee', w: Math.min(muTemp.cold, muOrbs.clear, muFlower.live) },
    { id: 'R9', text: 'IF EMF=High AND Flower=Withered AND Orbs=Absent THEN Aswang/Siren', w: Math.min(muEMF.high, muFlower.withered, muOrbs.absent) },
    { id: 'R10', text: 'IF Temp=Cold AND Flower=Withered AND Orbs=Absent THEN Dullahan/Dybbuk', w: Math.min(muTemp.cold, muFlower.withered, muOrbs.absent) },
    { id: 'R11', text: 'IF EMF=High AND Temp=Cold AND Orbs=Clear THEN Doppelganger', w: Math.min(muEMF.high, muTemp.cold, muOrbs.clear) },
    { id: 'R12', text: 'IF Flower=Wilting THEN Aggression=Agitated', w: muFlower.wilting },
    { id: 'R13', text: 'IF Orbs=Faint THEN Aggression=Agitated', w: muOrbs.faint },
    { id: 'R14', text: 'IF Temp=Hot THEN Aggression=Dormant', w: muTemp.hot },
    { id: 'R15', text: 'IF EMF=Med THEN Aggression=Agitated', w: muEMF.med },
    { id: 'R16', text: 'IF Sanity=Low THEN Aggression=Hunting', w: muSanity.low },
    { id: 'R17', text: 'IF Sanity=Mod AND Temp=Cold THEN Aggression=Agitated', w: Math.min(muSanity.mod, muTemp.cold) }
  ];

  const rawScores = {
    'Vex': rules[4].w,
    'Demon': rules[5].w,
    'Nightmare': rules[6].w,
    'Banshee': rules[7].w,
    'Aswang / Siren': rules[8].w,
    'Dullahan / Dybbuk': rules[9].w,
    'Doppelganger': rules[10].w
  };

  return { muSanity, muTemp, muEMF, muOrbs, muFlower, rules, rawScores, aggression: defuzzifyAggression(rules) };
}
