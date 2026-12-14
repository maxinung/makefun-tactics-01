// Deterministic staging for screenshots and playtests, reached with
// ?shot=cover|skill|victory. Each scene is an ordinary battle state built
// from the same units and rules a player would meet mid-game.

function place(battle, name, x, y, hp) {
  const unit = battle.units.find((u) => u.name === name);
  unit.x = x; unit.y = y; unit.drawX = x; unit.drawY = y;
  if (hp !== undefined) unit.hp = hp;
  return unit;
}

function setQueue(battle, names) {
  battle.queue = names
    .map((name) => battle.units.find((u) => u.name === name))
    .filter((u) => u && u.hp > 0)
    .map((u) => u.id);
  battle.activeId = battle.queue[0];
}

export function stageShot(battle, shot) {
  if (shot === 'cover') {
    battle.round = 3;
    place(battle, 'Bram', 4, 3, 24);
    place(battle, 'Tila', 2, 5, 17);
    place(battle, 'Noor', 3, 6, 18);
    place(battle, 'Pip', 4, 5, 15);
    place(battle, 'Skit', 4, 2, 9);
    place(battle, 'Rook', 7, 4, 11);
    place(battle, 'Vex', 7, 1, 12);
    place(battle, 'Mire', 9, 6, 13);
    place(battle, 'Ghor', 7, 5, 24);
    place(battle, 'Lace', 8, 3, 14);
    battle.units.find((u) => u.name === 'Bram').shield = 6;
    setQueue(battle, ['Tila', 'Skit', 'Noor', 'Vex', 'Bram', 'Lace', 'Pip', 'Ghor', 'Mire', 'Rook']);
    battle.hover = { x: 4, y: 2 };
    battle.cursor = { x: 4, y: 2 };
    battle.log = [
      { text: 'Pip flanks Skit: +3 damage, the imp staggers.', tone: 'good', round: 3 },
      { text: 'Vex shoots Bram — Pinewood cover turned it aside.', tone: 'plain', round: 3 },
      { text: 'Noor blooms ash over the ford, 2 caught in it.', tone: 'good', round: 2 },
      { text: 'Ghor lumbers through the shallows toward the shrine.', tone: 'bad', round: 2 },
    ];
  } else if (shot === 'skill') {
    battle.round = 4;
    place(battle, 'Bram', 4, 4, 21);
    place(battle, 'Tila', 3, 2, 14);
    place(battle, 'Noor', 4, 5, 16);
    place(battle, 'Pip', 6, 3, 19);
    place(battle, 'Skit', 7, 4, 8);
    place(battle, 'Rook', 8, 5, 11);
    place(battle, 'Nib', 7, 6, 12);
    place(battle, 'Vex', 9, 2, 13);
    place(battle, 'Mire', 10, 5, 11);
    place(battle, 'Ghor', 8, 3, 22);
    place(battle, 'Lace', 9, 0, 15);
    setQueue(battle, ['Noor', 'Skit', 'Pip', 'Vex', 'Bram', 'Lace', 'Tila', 'Ghor', 'Rook', 'Mire']);
    battle.skillArmed = true;
    battle.hover = { x: 7, y: 5 };
    battle.cursor = { x: 7, y: 5 };
    battle.log = [
      { text: 'The ash-kin bunch up at the shrine road — a gift for Noor.', tone: 'story', round: 4 },
      { text: 'Tila pins Rook to the stones. It cannot move next turn.', tone: 'good', round: 4 },
      { text: 'Ghor cracks Bram for 5 through his armour.', tone: 'bad', round: 3 },
    ];
  } else if (shot === 'victory') {
    battle.round = 6;
    battle.kills = 6;
    place(battle, 'Bram', 7, 4, 18);
    place(battle, 'Tila', 6, 5, 12);
    place(battle, 'Noor', 7, 6, 14);
    place(battle, 'Pip', 8, 3, 9);
    for (const unit of battle.units) {
      if (unit.side === 'ash') unit.hp = 0;
    }
    battle.phase = 'won';
    battle.queue = battle.units.filter((u) => u.hp > 0).map((u) => u.id);
    battle.activeId = battle.queue[0];
    battle.hover = null;
    battle.log = [
      { text: 'The last ash-kin scatters. The lanterns hold.', tone: 'good', round: 6 },
      { text: 'Pip fells Lace with a flanking strike for 10.', tone: 'good', round: 6 },
      { text: 'The shrine mends Noor for 4.', tone: 'good', round: 5 },
      { text: 'Ghor ends on an ember vent and burns for 3.', tone: 'bad', round: 5 },
    ];
  }
  battle.moved = false;
  battle.acted = false;
  return battle;
}
