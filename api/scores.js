var LANE_W = 2.2;
var JUMP_V = 12.2;
var GRAVITY = 39.4;
var DROP_V = -24;
var SLIDE_TICKS = 36;
var BUFFER_TICKS = 9;
var LANE_STEP = LANE_W / 8;
var HIT_HALF_WIDTH = .85;
var BODY_HALF_DEPTH = .3;
var SAFE_GAP = 14;
var STUMBLE_GAP = 3.5;
var GRACE_TICKS = 75;
var NERVE = 1.6;
var GAP_RECOVERY = .035;
/** Everything picked up or narrowly missed adds one. These are the counts where points start doubling, tripling and so on. */
var COMBO_STEPS = [
	5,
	12,
	22,
	35
];
var LOOKAHEAD = 130;
var FLY_V = 7;
var Act = {
	Left: 0,
	Right: 1,
	Jump: 2,
	Slide: 3,
	Fire: 4,
	Special: 5
};
var CLASSES = [
	"tactical",
	"assault",
	"bulwark",
	"vanguard",
	"heavy",
	"sniper",
	"techmarine"
];
var TURRET_EVERY = 10, TURRET_REACH = 60, LONG_RANGE = 90;
var BOOM_REACH = 60;
/** Ticks before another change of lane may add to the Vanguard's special, so that wiggling is not the fastest way to fill it. */
var STEP_REST = 45;
var OLD_ZIP = 84, OLD_SHIELD = 500, OLD_SCAN = 480;
/** Ticks: how long a swipe keeps the scan's hands off, and how long nothing hurts once it is over. */
var HANDS_ON = 40, HANDOVER = 60;
/** What the Tactical has left of his combo after a hit. */
var KEEPS = .5;
var ZIP_RATE = 2.3, GUN_REACH = 34, GUN_EVERY = 4;
/** How fast he changes lane, compared with the rest. */
var NIMBLE = {
	vanguard: 2.5,
	heavy: .6
}, OLD_NIMBLE = {
	vanguard: 1.6,
	heavy: .8
};
/** Metres: how far he runs before the shield is ready again. */
var SHIELD_EVERY = 1500;
/** Ticks between two bonks, and how many seconds of running each one clears. */
var BONK_EVERY = 60, BONK_CLEARS = 1.3, KICK_CLEARS = 1.3, LEAP_V = 11.5, SLAM_V = -34;
/** How long each lasts, in ticks. The watch slows the clock itself, so its ticks last nearly twice as long. */
var POWERS = {
	beer: 330,
	toaster: 270,
	halo: 720,
	magnet: 600,
	watch: 165
};
var POWER_KINDS = Object.keys(POWERS);
/** Points each is worth before the combo. */
var WORTH = {
	tooth: 5,
	ration: 10,
	coffee: 25,
	seal: 50,
	blueprint: 100
};
/** Out of reach of one jump (1.8 m), and comfortably inside two (3 m or more): the Assault clears anything that stands on the floor. What hangs from the roof goes all the way up. */
var OVER = 2.1;
var LOW = {
	need: "jump",
	half: .4,
	top: .95,
	bottom: 0
}, HIGH = {
	need: "slide",
	half: .3,
	top: OVER,
	bottom: 1.15
}, TALL = {
	need: "switch",
	half: .6,
	top: OVER,
	bottom: 0
}, HUNG = {
	...HIGH,
	top: 9,
	hangs: true
};
var SHAPE = {
	forms: {
		...LOW,
		from: 0
	},
	vending: {
		...TALL,
		from: 0
	},
	snot: {
		...LOW,
		top: .4,
		from: 60
	},
	gate: {
		...HIGH,
		from: 90
	},
	pod: {
		...TALL,
		from: 130
	},
	grandad: {
		...TALL,
		from: 170,
		comes: [.28, 5]
	},
	chain: {
		...HUNG,
		from: 200
	},
	boy: {
		...LOW,
		foe: true,
		comes: [.45, 7]
	},
	buggy: {
		...LOW,
		half: .6,
		comes: [.8, 9]
	},
	biter: {
		...LOW,
		foe: true,
		comes: [.45, 7]
	},
	wrecker: HUNG,
	bucket: {
		...TALL,
		comes: [.2, 4]
	},
	elf: {
		...TALL,
		half: .4,
		foe: true,
		comes: [.3, 5]
	},
	fence: { ...LOW },
	disc: {
		...HIGH,
		comes: [1.6, 9]
	},
	portal: {
		...TALL,
		half: .4
	},
	swarm: {
		...LOW,
		top: .6,
		foe: true,
		comes: [.6, 8]
	},
	eggs: { ...LOW },
	tail: HUNG,
	junior: { ...TALL }
};
/** Everything a faction brings. Its foe comes on top. */
var SETS = {
	station: [
		"forms",
		"vending",
		"snot",
		"gate",
		"pod",
		"grandad",
		"chain"
	],
	orcs: [
		"buggy",
		"biter",
		"wrecker",
		"bucket"
	],
	elves: [
		"fence",
		"disc",
		"portal"
	],
	bugs: [
		"eggs",
		"tail",
		"junior"
	]
};
var FOE = {
	orcs: "boy",
	elves: "elf",
	bugs: "swarm"
};
var ORDER = [
	"orcs",
	"elves",
	"bugs"
];
var FIRST = 250, LASTS = 300, EVERY = 520;
/** The alarm goes off this many metres early. */
var WARNING = 30;
/** Which invasion covers this stretch of the course, if any. They take turns. */
function invasionAt(z) {
	const n = Math.floor((z - FIRST) / EVERY), start = FIRST + n * EVERY;
	return n < 0 || z >= start + LASTS ? null : {
		n,
		faction: ORDER[n % 3],
		start,
		end: start + LASTS
	};
}
/** The next hole that is not behind him yet. The first is early, then one after every invasion. The edges line up with the nine-metre station sections. */
function holeFrom(z) {
	for (let n = Math.max(0, Math.floor((z - 200) / EVERY));; n++) {
		const lip = n ? 9 * Math.round((70 + n * EVERY - 3.5) / 9) + 3.5 : 129.5;
		if (lip + 99 + 20 > z) return {
			lip,
			land: lip + 26,
			end: lip + 99
		};
	}
}
/** Metres further away a thing really is than its place on the course. It closes to nothing by the time they meet, so timing never depends on it. */
function lead(kind, away) {
	const s = SHAPE[kind];
	return s.comes ? Math.min(s.comes[1], Math.max(0, away - s.half - BODY_HALF_DEPTH) * s.comes[0]) : 0;
}
var ELF_LEAP = 13;
/** The lane a thing is in right now. Elves start one lane over and leap; the line on the floor shows where to. */
function laneNow(o, away) {
	return o.kind === "elf" && away > ELF_LEAP ? o.lane === 1 ? o.id % 2 ? 0 : 2 : 1 : o.lane;
}
/** Ticks to refill one squirt. */
var REFILL = 80, RANGE = 30, SQUIRT_REST = 9, STOMP_V = 7.5;
function rng(seed) {
	let a = seed >>> 0;
	return () => {
		a = a + 0x6d2b79f5 >>> 0;
		let t = Math.imul(a ^ a >>> 15, 1 | a);
		t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
		return ((t ^ t >>> 14) >>> 0) / 4294967296;
	};
}
var laneX = (lane) => (lane - 1) * LANE_W;
/** Metres a second. Climbs quickly, then flattens so skill decides. */
var speedAt = (d) => 13 + 16 * (d / (d + 750));
/** Seconds between rows. */
var rowTime = (d) => 1 - .32 * (d / (d + 800));
var Sim = class {
	tick = 0;
	dist = 0;
	x = 0;
	y = 0;
	vy = 0;
	lane = 1;
	/** 0 = full armour, 4 = nothing left but a censor bar. */
	stage = 0;
	slide = 0;
	gap = SAFE_GAP;
	slow = 0;
	safeTicks = 0;
	/** combo lasts until he is hit. */
	combo = 0;
	topCombo = 0;
	bonus = 0;
	loot = 0;
	nears = 0;
	kills = 0;
	/** Squirts left, and ticks until the next one is back. */
	shots = 6;
	refill = 0;
	squirtRest = 0;
	/** The faction on the station now. */
	invasion = null;
	paidFor = -1;
	dead = null;
	killer = null;
	obstacles = [];
	lootList = [];
	pickups = [];
	rows = [];
	/** Ticks left of each power-up. */
	power = {
		beer: 0,
		toaster: 0,
		halo: 0,
		magnet: 0,
		watch: 0
	};
	events = [];
	log = [];
	seed;
	rand;
	nextZ = 42;
	safe = 1;
	ids = 0;
	nextPower = 70;
	lastPower = -1;
	wantJump = 0;
	wantSlide = 0;
	leftLane = -1;
	leftAt = -999;
	slideAt = -999;
	/** What the class adds. charge: things picked up towards the special. bonk, scan, ram, zip, gun: ticks left of each special. plate: the Heavy's spare armour is still on. slamming: on his way up or down. shieldAt: where the shield is ready again. */
	charge = 0;
	scan = 0;
	ram = 0;
	zip = 0;
	gun = 0;
	cloak = 0;
	turret = 0;
	bonk = 0;
	/** Where the sentry gun stands. */ post = 0;
	plate = false;
	/** The Heavy's next shot is an explosive one, and where he gets the next. */ boom = false;
	boomAt = 300;
	stepAt = -99;
	slamming = false;
	shieldAt = 0;
	/** In the air on his second jump. */ leapt = false;
	airJumps = 0;
	/** The safe path while a scan is on, and which step of it comes next. */
	way = [];
	wayAt = 0;
	/** Without a class there are no perks and no special: that is the tutorial, until its last lesson. */
	cls;
	rules;
	constructor(seed, cls = null, rules = 5) {
		this.rules = rules;
		this.cls = cls;
		this.plate = cls === "heavy" && rules < 5;
		this.seed = seed >>> 0;
		this.rand = rng(seed);
		this.fill();
	}
	/** No holes in the floor. */
	flat = false;
	/** Replaces the random course with a fixed one, for the tutorial. */
	course(obstacles, loot, rows = []) {
		this.obstacles = obstacles;
		this.lootList = loot;
		this.pickups = [];
		this.rows = rows;
		this.nextZ = 1e400;
		this.flat = true;
	}
	/** The special is ready to use. */
	get charged() {
		return !!this.cls && this.charge >= 24;
	}
	/** The Bulwark's shield will take the next hit. */
	get shielded() {
		return this.cls === "bulwark" && this.dist >= this.shieldAt;
	}
	/** Nothing can hurt him, and what he runs into breaks. */
	get smashing() {
		return this.power.beer > 0 || this.ram > 0;
	}
	/** Up out of reach of nearly everything. */
	get aloft() {
		return this.power.toaster > 0 || this.zip > 0;
	}
	/** Loot from every lane comes to him. */
	get pulling() {
		return this.power.magnet > 0 || this.zip > 0 && this.rules > 1;
	}
	/** Metres until the shield is ready again. */
	get shieldEvery() {
		return this.rules < 3 ? OLD_SHIELD : SHIELD_EVERY;
	}
	/** Ticks a scan lasts. */
	get scanFor() {
		return this.rules < 3 ? OLD_SCAN : 360;
	}
	/** The scan is running for him. */
	get steering() {
		return this.scan > 0 && this.rules > 2;
	}
	/** A special is running. */
	get busy() {
		return this.slamming || this.bonk > 0 || this.scan > 0 || this.ram > 0 || this.zip > 0 || this.gun > 0 || this.cloak > 0 || this.turret > 0;
	}
	get falling() {
		const h = this.flat ? null : holeFrom(this.dist);
		return !!h && this.dist > h.lip && this.dist < h.land;
	}
	/** Gulp runs closer behind her own children. */
	get leash() {
		return SAFE_GAP - NERVE * this.stage - (this.invasion === "bugs" ? 3 : 0);
	}
	/** What the combo multiplies points by, 1 to 5. */
	get times() {
		return 1 + COMBO_STEPS.filter((n) => this.combo >= n).length;
	}
	/** Adds one to the combo, then pays out at the new rate. */
	earn(points) {
		this.combo += this.cls === "tactical" && this.combo % 3 === 1 ? 2 : 1;
		this.topCombo = Math.max(this.topCombo, this.combo);
		const n = points * this.times;
		this.bonus += n;
		return n;
	}
	get score() {
		return Math.floor(this.dist) + this.bonus;
	}
	get speed() {
		return speedAt(this.dist) * (this.zip > 0 ? ZIP_RATE : 1) * (this.slow > 0 ? .72 : 1);
	}
	/** 0 = Gulp is far off, 1 = about to bite. */
	get danger() {
		return Math.max(0, Math.min(1, (SAFE_GAP - this.gap) / 10.5));
	}
	step(acts = []) {
		this.events = [];
		if (this.dead) return;
		for (const act of acts) {
			this.log.push({
				tick: this.tick,
				act
			});
			if (act < Act.Fire) this.handsOn = this.tick + HANDS_ON;
			this.input(act);
		}
		this.steer();
		this.move();
		this.patrol();
		this.collide();
		this.follow();
		this.fill();
		this.tick++;
	}
	input(a) {
		if (a === Act.Left || a === Act.Right) {
			const to = this.lane + (a === Act.Left ? -1 : 1);
			if (to < 0 || to > 2) return;
			this.leftLane = this.lane;
			this.leftAt = this.tick;
			this.lane = to;
			this.events.push({ t: "lane" });
			if (this.cls === "vanguard" && this.rules > 4 && this.charge < 24 && !this.busy && this.tick - this.stepAt >= STEP_REST) {
				this.stepAt = this.tick;
				this.fuel();
				this.events.push({
					t: "step",
					charge: this.charge
				});
			}
		} else if (a === Act.Fire) this.fire();
		else if (a === Act.Special) this.special();
		else if (a === Act.Jump && this.airJumps > 0 && !this.slamming && !this.aloft && this.y > 0 && !(this.y < .5 && this.vy < 0) && !this.falling) {
			this.airJumps--;
			this.vy = JUMP_V;
			this.leapt = true;
			this.wantSlide = 0;
			this.events.push({ t: "jump2" });
		} else if (a === Act.Jump) {
			this.wantJump = BUFFER_TICKS;
			this.wantSlide = 0;
		} else {
			this.wantSlide = BUFFER_TICKS;
			this.wantJump = 0;
			if (this.y > 0 && !this.slamming) {
				this.vy = DROP_V;
				this.wantSlide = 30;
			}
		}
	}
	special() {
		if (!this.charged || this.busy) return;
		if ((this.cls === "assault" || this.cls === "vanguard") && (this.power.toaster > 0 || this.falling)) return;
		this.charge = 0;
		this.events.push({
			t: "special",
			cls: this.cls
		});
		if (this.cls === "bulwark") this.ram = 165;
		else if (this.cls === "heavy") this.gun = 240;
		else if (this.cls === "sniper") this.cloak = 330;
		else if (this.cls === "techmarine") {
			this.turret = 240;
			this.post = this.dist + this.speed * 3;
		} else if (this.cls === "vanguard") {
			this.zip = this.rules < 2 ? OLD_ZIP : 120;
			this.gap = this.leash;
		} else if (this.cls === "assault") this.bonk = 300;
		else {
			this.scan = this.scanFor;
			this.plan();
		}
	}
	/**
	* The scan's safe path: for every row until it ends, the lane with the least to do. It starts where he is.
	* The rest of those rows is laid out early for this. That changes nothing about the course, which only depends on the seed.
	*/
	plan() {
		const end = this.dist + speedAt(this.dist + 250) * (this.scanFor / 60) + 20;
		while (this.nextZ < end) this.addRow();
		const rows = this.rows.filter((r) => r.z + .95 > this.dist), at = (z, lane) => this.obstacles.find((o) => o.z === z && o.lane === lane && !o.done && !o.broken);
		let best = [
			0,
			1,
			2
		].map((lane) => ({
			cost: lane === this.lane ? 0 : 1e6,
			steps: []
		}));
		rows.forEach((r, i) => {
			const hurry = !i && (r.z - this.dist) / this.speed < .35;
			best = [
				0,
				1,
				2
			].map((lane) => {
				const o = at(r.z, lane), here = (o ? SHAPE[o.kind].need === "switch" ? 1e3 : 3 : 0) + (lane === r.safe ? 0 : 1.5);
				const from = best.map((b, l) => b.cost + [
					0,
					hurry ? 100 : 1,
					hurry ? 200 : 50
				][Math.abs(l - lane)]), l = from.indexOf(Math.min(...from));
				return {
					cost: from[l] + here,
					steps: [...best[l].steps, {
						z: r.z,
						lane,
						o
					}]
				};
			});
		});
		this.way = [{
			z: this.dist,
			lane: this.lane
		}, ...best.reduce((a, b) => b.cost < a.cost ? b : a).steps];
		this.wayAt = 1;
	}
	handsOn = 0;
	/** While the scan runs, he takes the safe path himself. After a swipe he leaves the lane alone for a moment, unless that would hurt. None of this is in the log: a replay steers the same way. */
	steer() {
		if (!this.steering || this.falling) return;
		const w = this.way[this.wayAt];
		if (!w) return;
		const ahead = (lane) => this.obstacles.find((o) => o.z === w.z && o.lane === lane && !o.done && !o.broken), secs = (o) => (o.z - SHAPE[o.kind].half - this.dist) / this.speed;
		let o = ahead(this.lane);
		if (!(this.tick < this.handsOn && !(o && SHAPE[o.kind].need === "switch" && secs(o) < .45)) && this.lane !== w.lane) {
			this.input(w.lane < this.lane ? Act.Left : Act.Right);
			o = ahead(this.lane);
		}
		if (!o || this.aloft) return;
		const t = secs(o), need = SHAPE[o.kind].need;
		if (this.y > 0) {
			if (need === "slide" && t < .3 && this.vy > DROP_V) this.input(Act.Slide);
			return;
		}
		if (need === "jump" && t < .2 && t > 0) this.input(Act.Jump);
		else if (need === "slide" && t < .2 && this.slide < 8) this.input(Act.Slide);
	}
	/** Staying on the safe path builds the combo faster. */
	follow() {
		if (this.scan <= 0) return;
		for (; this.wayAt < this.way.length && this.way[this.wayAt].z < this.dist; this.wayAt++) {
			if (Math.abs(this.x - laneX(this.way[this.wayAt].lane)) >= HIT_HALF_WIDTH) continue;
			this.combo += 2;
			this.events.push({
				t: "path",
				points: this.earn(10)
			});
		}
	}
	/** The minigun: everything in his lane goes, alive or not. */
	hose() {
		if (this.gun <= 0 || this.gun % GUN_EVERY) return;
		let reach = GUN_REACH;
		for (const o of this.obstacles) {
			const away = o.z - this.dist, there = away + lead(o.kind, away);
			if (o.done || o.broken || away < 0 || there > GUN_REACH || laneNow(o, away) !== this.lane) continue;
			reach = there;
			if (SHAPE[o.kind].foe) this.kill(o, "squirt");
			else {
				o.hit = o.done = o.broken = true;
				this.earn(20);
				this.events.push({
					t: "crash",
					kind: o.kind,
					lane: o.lane,
					z: o.z + lead(o.kind, away)
				});
			}
			break;
		}
		this.events.push({
			t: "squirt",
			lane: this.lane,
			reach,
			auto: true
		});
	}
	/** The Techmarine's sentry gun. It lands far ahead of him and shoots whatever is nearest to him, in any lane, until he runs past it. */
	sentry() {
		if (this.turret <= 0 || this.turret > 210 || this.turret % TURRET_EVERY) return;
		for (const o of this.obstacles) {
			const away = o.z - this.dist, there = away + lead(o.kind, away);
			if (o.done || o.broken || away < 0 || there > TURRET_REACH) continue;
			const lane = laneNow(o, away), z = this.dist + there;
			if (SHAPE[o.kind].foe) this.kill(o, "squirt");
			else {
				o.hit = o.done = o.broken = true;
				this.earn(15);
				this.events.push({
					t: "crash",
					kind: o.kind,
					lane: o.lane,
					z
				});
			}
			this.events.push({
				t: "sentry",
				lane,
				z
			});
			return;
		}
	}
	/** Hammer time: up he goes, once a second. It waits while there is no floor to hit. */
	hammer() {
		if (this.bonk <= 0 || this.aloft || this.falling) return;
		if (this.bonk % BONK_EVERY === 0) {
			this.slamming = true;
			this.vy = LEAP_V;
			this.y = Math.max(this.y, 1e-6);
			this.slide = this.wantJump = this.wantSlide = 0;
			this.safeTicks = Math.max(this.safeTicks, 45);
		}
		if (--this.bonk === 0) this.events.push({ t: "done" });
	}
	/** He is back on the floor. Everybody notices. */
	slam() {
		const kick = this.cls === "vanguard", reach = this.speed * (kick ? KICK_CLEARS : BONK_CLEARS);
		this.slamming = false;
		let n = 0;
		for (const o of this.obstacles) {
			const away = o.z - this.dist;
			if (o.done || o.broken || away < -1 || away > reach) continue;
			n++;
			if (SHAPE[o.kind].foe) {
				this.kill(o, "slam");
				continue;
			}
			o.hit = o.done = o.broken = true;
			this.earn(15);
			this.events.push({
				t: "crash",
				kind: o.kind,
				lane: o.lane,
				z: o.z + lead(o.kind, away)
			});
		}
		this.events.push(kick ? {
			t: "kick",
			n
		} : {
			t: "slam",
			n: 300 / BONK_EVERY - Math.floor(this.bonk / BONK_EVERY)
		});
	}
	/** Hits the first thing in his lane. If it is alive, it goes. If it isn't, it gets wet. */
	/**
	* One shot. It stops at the first foe, unless a Sniper fired it: his goes through all of them.
	* A Techmarine has a second gun on his shoulder for the lane on his right, or on his left when there is no lane on his right.
	*/
	fire() {
		if (this.squirtRest > 0 || this.gun > 0) return;
		if (this.boom) {
			this.blow();
			return;
		}
		if (this.shots <= 0) {
			this.events.push({ t: "dry" });
			return;
		}
		this.shots--;
		this.squirtRest = SQUIRT_REST;
		this.shot(this.lane);
		if (this.cls === "techmarine") this.shot(this.lane < 2 ? this.lane + 1 : this.lane - 1, true);
	}
	/** The explosive bullet: nothing in his lane is left standing. It costs no water. */
	blow() {
		this.boom = false;
		this.boomAt = this.dist + 300;
		this.squirtRest = SQUIRT_REST;
		let n = 0;
		for (const o of this.obstacles) {
			const away = o.z - this.dist, there = away + lead(o.kind, away);
			if (o.done || o.broken || away < 0 || there > BOOM_REACH || laneNow(o, away) !== this.lane) continue;
			n++;
			if (SHAPE[o.kind].foe) this.kill(o, "squirt");
			else {
				o.hit = o.done = o.broken = true;
				this.earn(10);
				this.events.push({
					t: "crash",
					kind: o.kind,
					lane: o.lane,
					z: this.dist + there
				});
			}
		}
		this.events.push({
			t: "boom",
			lane: this.lane,
			n
		});
	}
	/** One step closer to the special. */
	fuel() {
		if (this.cls && this.charge < 24 && !this.busy && ++this.charge === 24) this.events.push({ t: "charged" });
	}
	shot(lane, shoulder) {
		const through = this.cls === "sniper";
		let reach = through ? LONG_RANGE : RANGE;
		const hit = [];
		for (const o of this.obstacles) {
			const away = o.z - this.dist, there = away + lead(o.kind, away);
			if (o.done || o.broken || away < 0 || there > reach || !SHAPE[o.kind].foe || laneNow(o, away) !== lane) continue;
			hit.push(o);
			if (!through) {
				reach = there;
				break;
			}
		}
		this.events.push({
			t: "squirt",
			lane,
			reach,
			shoulder
		});
		for (const o of hit) this.kill(o, "squirt");
	}
	kill(o, by) {
		const away = o.z - this.dist;
		o.hit = o.done = o.broken = true;
		this.kills++;
		const points = this.earn(by === "stomp" ? 40 : 20);
		this.gap = Math.min(this.leash, this.gap + .5);
		this.events.push({
			t: "kill",
			kind: o.kind,
			lane: laneNow(o, away),
			z: o.z + lead(o.kind, away),
			by,
			points
		});
	}
	patrol() {
		this.hose();
		this.sentry();
		if (this.cls === "heavy" && this.rules > 4 && !this.boom && this.dist >= this.boomAt) {
			this.boom = true;
			this.events.push({ t: "loaded" });
		}
		if (this.squirtRest > 0) this.squirtRest--;
		if (this.shots < 6 && ++this.refill >= REFILL) {
			this.refill = 0;
			this.shots++;
		}
		const now = (invasionAt(this.dist) ?? invasionAt(this.dist + WARNING))?.faction ?? null;
		if (now === this.invasion) return;
		if (this.invasion) this.events.push({
			t: "repelled",
			faction: this.invasion,
			points: this.earn(100)
		});
		if (now) {
			this.shots = 6;
			this.events.push({
				t: "invade",
				faction: now,
				points: 0
			});
		}
		this.invasion = now;
	}
	move() {
		this.hammer();
		const flying = this.aloft, hole = this.flat ? null : holeFrom(this.dist);
		if (!!hole && this.dist > hole.lip && this.dist < hole.land) this.wantJump = this.wantSlide = this.slide = 0;
		if (flying) this.slamming = false;
		if (flying) {
			this.leapt = false;
			this.y = Math.min(3, this.y + FLY_V / 60);
			this.vy = 0;
			this.slide = 0;
			this.wantJump = this.wantSlide = 0;
		} else if (this.y <= 0) {
			if (this.wantJump > 0) {
				this.vy = JUMP_V;
				this.y = 1e-6;
				this.slide = 0;
				this.wantJump = 0;
				this.airJumps = this.cls === "assault" ? 1 : 0;
				this.events.push({ t: "jump" });
			} else if (this.wantSlide > 0) {
				this.slide = SLIDE_TICKS;
				this.slideAt = this.tick;
				this.wantSlide = 0;
				this.events.push({ t: "slide" });
			}
		}
		if (this.y > 0 && !flying) {
			this.vy -= GRAVITY / 60;
			if (this.slamming && this.vy < 2) this.vy = SLAM_V;
			this.y += this.vy / 60;
			if (this.y <= 0) {
				this.y = 0;
				this.vy = 0;
				this.leapt = false;
				if (this.slamming) this.slam();
				else this.events.push({ t: "land" });
			}
		}
		if (this.wantJump > 0) this.wantJump--;
		if (this.wantSlide > 0) this.wantSlide--;
		if (this.slide > 0) this.slide--;
		if (this.slow > 0) this.slow--;
		if (this.safeTicks > 0) this.safeTicks--;
		for (const k of POWER_KINDS) if (this.power[k] > 0 && --this.power[k] === 0) {
			if (k === "toaster" || k === "beer") this.safeTicks = Math.max(this.safeTicks, 60);
			this.events.push({
				t: "fade",
				what: k
			});
		}
		for (const k of [
			"scan",
			"ram",
			"zip",
			"gun",
			"cloak",
			"turret"
		]) if (this[k] > 0 && --this[k] === 0) {
			if (k === "scan" && this.rules > 2) this.safeTicks = Math.max(this.safeTicks, HANDOVER);
			if (k === "ram" || k === "zip" || k === "cloak") this.safeTicks = Math.max(this.safeTicks, k === "zip" ? 60 : 45);
			if (k === "zip" && this.rules > 1 && !this.power.toaster) {
				this.slamming = true;
				this.vy = SLAM_V;
			}
			this.events.push({ t: "done" });
		}
		const tx = laneX(this.lane), dx = tx - this.x, side = LANE_STEP * (this.cls && (this.rules < 5 ? OLD_NIMBLE : NIMBLE)[this.cls] || 1);
		this.x = Math.abs(dx) <= side ? tx : this.x + (dx > 0 ? side : -side);
		const was = this.dist;
		this.dist += this.speed / 60;
		if (this.cls === "bulwark" && was < this.shieldAt && this.shielded) this.events.push({ t: "ready" });
		if (hole) {
			if (was <= hole.lip && this.dist > hole.lip) this.events.push({ t: "fall" });
			if (was < hole.land && this.dist >= hole.land) this.events.push({ t: "crater" });
		}
		this.gap = Math.min(this.leash, this.gap + GAP_RECOVERY);
	}
	collide() {
		const top = this.y + (this.slide > 0 ? .8 : 1.75);
		for (const o of this.obstacles) {
			if (o.done) continue;
			const s = SHAPE[o.kind], reach = s.half + BODY_HALF_DEPTH;
			const pen = this.dist - (o.z - reach);
			if (pen < 0) break;
			if (pen > reach * 2) {
				o.done = true;
				if (!o.hit && !this.aloft) this.judge(o);
				continue;
			}
			if (Math.abs(this.x - laneX(o.lane)) >= HIT_HALF_WIDTH) continue;
			if (this.aloft) {
				if (s.hangs && !o.hit) {
					o.hit = o.broken = true;
					this.events.push({
						t: "crash",
						kind: o.kind,
						lane: o.lane,
						z: o.z
					});
				}
				continue;
			}
			if (this.cloak > 0) {
				if (!o.hit) {
					o.hit = true;
					this.events.push({
						t: "ghost",
						points: this.earn(40)
					});
				}
				continue;
			}
			o.touched = true;
			o.minY = Math.min(o.minY, this.y);
			if (!o.hit && s.foe && this.y >= s.top && !this.slamming) {
				this.vy = STOMP_V;
				this.airJumps = this.cls === "assault" ? 1 : 0;
				this.kill(o, "stomp");
				continue;
			}
			if (o.hit || this.y >= s.top || top <= s.bottom) continue;
			o.hit = true;
			if (this.smashing) {
				o.broken = true;
				this.earn(25);
				this.events.push({
					t: "crash",
					kind: o.kind,
					lane: o.lane,
					z: o.z
				});
				continue;
			}
			if (this.safeTicks <= 0 && this.shielded) {
				this.shieldAt = this.dist + this.shieldEvery;
				this.safeTicks = GRACE_TICKS;
				this.events.push({ t: "block" });
			}
			if (this.safeTicks <= 0 && this.power.halo > 0) {
				this.power.halo = 0;
				this.safeTicks = GRACE_TICKS;
				this.events.push({ t: "saved" });
			}
			if (this.safeTicks <= 0 && this.rules > 3 && this.charged) {
				this.special();
				if (!this.charged) {
					this.safeTicks = GRACE_TICKS;
					this.events.push({
						t: "rescue",
						cls: this.cls
					});
				}
			}
			const last = this.safeTicks <= 0 && this.stage >= 4;
			if (last) this.killer = o.kind;
			if (last && o.kind === "vending") {
				this.lane = o.lane;
				this.dist = Math.min(this.dist, o.z - reach);
				this.die("vending");
				return;
			}
			if (last && o.kind === "snot") {
				this.die("slip");
				return;
			}
			o.broken = true;
			this.events.push({
				t: "crash",
				kind: o.kind,
				lane: o.lane,
				z: o.z
			});
			if (last) {
				this.die("gulp");
				return;
			}
			this.strip();
		}
		for (const c of this.lootList) {
			const pulled = this.pulling;
			if (c.taken || Math.abs(c.z - this.dist) > (pulled ? 1.2 : .7) || !pulled && Math.abs(this.x - laneX(c.lane)) > .9 || (c.high ? this.y < 1.5 : this.y > 1.5 && !pulled && !this.slamming && !this.aloft)) continue;
			c.taken = true;
			const points = this.earn(WORTH[c.what]);
			this.loot += points;
			this.gap = Math.min(this.leash, this.gap + .2);
			this.events.push({
				t: "loot",
				what: c.what,
				points
			});
			this.fuel();
		}
		for (const p of this.pickups) if (!p.taken && Math.abs(p.z - this.dist) < .8 && Math.abs(this.x - laneX(p.lane)) < 1.1 && (this.y < 2 || this.aloft)) {
			p.taken = true;
			this.activate(p.what);
		}
	}
	activate(what) {
		this.power[what] = POWERS[what];
		this.events.push({
			t: "power",
			what
		});
		if (what !== "toaster") return;
		const end = this.dist + this.speed * 4;
		let lane = this.lane, way = lane === 2 ? -1 : 1, i = 0;
		for (let z = this.dist + 10; z < end; z += 5) {
			this.lootList.push({
				what: i % 4 === 3 ? "ration" : "tooth",
				id: this.ids++,
				lane,
				z,
				taken: false,
				high: true
			});
			if (++i % 4 === 0) {
				if (lane + way < 0 || lane + way > 2) way = -way;
				lane += way;
			}
		}
		this.lootList.sort((a, b) => a.z - b.z);
	}
	/** Called as an obstacle goes past: was that uncomfortably close? */
	judge(o) {
		if (this.leapt && o.touched && SHAPE[o.kind].top === 2.1) {
			this.gap = Math.min(this.leash, this.gap + 2);
			this.events.push({
				t: "vault",
				kind: o.kind,
				points: this.earn(40)
			});
			return;
		}
		const crossed = this.tick - Math.round((SHAPE[o.kind].half + BODY_HALF_DEPTH) * 2 / this.speed * 60);
		const swerved = !o.touched && this.leftLane === o.lane && crossed - this.leftAt < 14;
		const skimmed = o.touched && o.minY >= SHAPE[o.kind].top && o.minY - SHAPE[o.kind].top < .3;
		const ducked = o.touched && SHAPE[o.kind].need === "slide" && crossed - this.slideAt < 10;
		if (!swerved && !skimmed && !ducked) return;
		this.nears++;
		const points = this.earn(25);
		this.gap = Math.min(this.leash, this.gap + 2);
		this.events.push({
			t: "near",
			times: this.times,
			points
		});
	}
	/** One hit, one layer. */
	strip() {
		if (this.safeTicks > 0) return;
		if (this.plate) {
			this.plate = false;
			this.gap = Math.min(this.gap, SAFE_GAP * .5);
			this.slow = 24;
			this.safeTicks = GRACE_TICKS;
			this.combo = 0;
			this.events.push({ t: "plate" });
			return;
		}
		const kept = this.cls === "tactical" && this.rules > 2 ? Math.floor(this.combo * KEEPS) : 0, lost = this.combo - kept;
		this.stage++;
		this.gap = STUMBLE_GAP;
		this.slow = 24;
		this.safeTicks = GRACE_TICKS;
		this.combo = kept;
		this.events.push({
			t: "strip",
			stage: this.stage,
			lost
		});
	}
	die(how) {
		this.dead = how;
		this.events.push({
			t: "death",
			how
		});
	}
	fill() {
		while (this.nextZ < this.dist + LOOKAHEAD) this.addRow();
		const gone = this.dist - 12;
		while (this.obstacles.length && this.obstacles[0].z < gone) this.obstacles.shift();
		while (this.lootList.length && this.lootList[0].z < gone) this.lootList.shift();
		while (this.pickups.length && this.pickups[0].z < gone) this.pickups.shift();
		while (this.rows.length && this.rows[0].z < gone) this.rows.shift();
	}
	addRow() {
		const z = this.nextZ, r = this.rand, hard = z / (z + 600);
		this.safe = Math.max(0, Math.min(2, this.safe + Math.floor(r() * 3) - 1));
		const hole = holeFrom(z);
		if (z > hole.lip - 10 && z < hole.land + 9) {
			const len = Math.max(10, speedAt(z) * rowTime(z));
			this.rows.push({
				z,
				safe: this.safe
			});
			for (let i = 0; i < 4; i++) if (z + i * 2.6 > hole.lip + 2) this.lootList.push({
				what: i === 3 ? "ration" : "tooth",
				id: this.ids++,
				lane: this.safe,
				z: z + i * 2.6,
				taken: false,
				high: false
			});
			this.nextZ = z + len;
			return;
		}
		const put = (lane, kind) => this.obstacles.push({
			id: this.ids++,
			kind,
			lane,
			z,
			hit: false,
			done: false,
			broken: false,
			minY: 99,
			touched: false
		});
		const raid = invasionAt(z), open = SETS[raid?.faction ?? "station"].filter((k) => (SHAPE[k].from ?? 0) <= z), foe = raid && FOE[raid.faction];
		const any = (tall, n) => {
			const fit = open.filter((k) => SHAPE[k].need === "switch" === tall);
			return fit[Math.floor(n * fit.length)];
		};
		const flood = raid?.faction === "bugs" && r() < .4;
		for (let lane = 0; lane < 3; lane++) {
			const roll = r(), tall = r(), pick = r(), alive = r();
			if (lane === this.safe) {
				if (roll < .22 + .33 * hard) put(lane, foe && SHAPE[foe].need === "jump" && alive < .4 ? foe : any(false, pick));
			} else if (flood) put(lane, "swarm");
			else if (roll < .45 + .45 * hard) put(lane, foe && alive < .45 ? foe : any(tall < .45, pick));
		}
		this.rows.push({
			z,
			safe: this.safe
		});
		const len = Math.max(10, speedAt(z) * rowTime(z));
		const past = Math.floor((z - FIRST - LASTS) / EVERY), reward = past > this.paidFor && !raid;
		if (reward) this.paidFor = past;
		if (reward || z >= this.nextPower) {
			let n = Math.floor(r() * (POWER_KINDS.length - (this.lastPower < 0 ? 0 : 1)));
			if (this.lastPower >= 0 && n >= this.lastPower) n++;
			this.lastPower = n;
			this.pickups.push({
				id: this.ids++,
				lane: this.safe,
				z: z + len * .5,
				what: POWER_KINDS[n],
				taken: false
			});
			this.nextPower = z + 170 + r() * 110;
		} else if (r() < .6) {
			const luck = r(), side = r();
			if (luck < .18) this.lootList.push({
				what: luck < .06 ? "blueprint" : "seal",
				id: this.ids++,
				lane: this.safe === 1 ? side < .5 ? 0 : 2 : 1,
				z: z + len * .45,
				taken: false,
				high: false
			});
			else for (let i = 0; i < 3; i++) this.lootList.push({
				what: luck < .32 ? "coffee" : luck < .56 ? "ration" : "tooth",
				id: this.ids++,
				lane: this.safe,
				z: z + len * .35 + i * 1.5,
				taken: false,
				high: false
			});
		}
		this.nextZ = z + len;
	}
};
/** Plays a recorded run again. This is what a server would do to check a score. */
function replay(seed, log, ticks, cls = null, rules = 5) {
	const s = new Sim(seed, cls, rules);
	let i = 0;
	while (s.tick < ticks && !s.dead) {
		const acts = [];
		while (i < log.length && log[i].tick === s.tick) acts.push(log[i++].act);
		s.step(acts);
	}
	return s;
}
/** Words that have no place on a board anyone can read. Checked with the usual digit tricks undone. */
var NO = /n[i1]gg|f[a4]gg|k[i1]ke|ch[i1]nk|sp[i1]ck?$|tr[a4]nny|r[a4]p[ei]|h[i1]tl|n[a4]z[i1]|c[u]nt|p[a4]ed[o0]/i;
/** The name as it will be shown, or nothing if it can't be used. */
function cleanName(raw) {
	if (typeof raw !== "string") return "";
	const name = [...raw.normalize("NFC").replace(/[^\p{L}\p{M}\p{N} _.!?'-]/gu, "").replace(/\p{M}{4,}/gu, "").replace(/\s+/g, " ").trim()].slice(0, 14).join("").trim();
	return /[\p{L}\p{N}]/u.test(name) && !NO.test(name.replace(/[^\p{L}\p{N}]/gu, "")) ? name : "";
}
// server/scores.ts
var KEEP = 100, BRANCH = "scores", PATH = "scores.json", LONG = 162e3, env = globalThis.process.env;
var json = (body, status = 200, hold = 0) => new Response(JSON.stringify(body), {
	status,
	headers: {
		"content-type": "application/json",
		"cache-control": hold ? `public, s-maxage=${hold}, stale-while-revalidate=60` : "no-store"
	}
});
var No = class extends Error {
	status;
	constructor(status, why) {
		super(why);
		this.status = status;
	}
};
async function github(path, init = {}) {
	const repo = env.SCORES_REPO ?? `${env.VERCEL_GIT_REPO_OWNER}/${env.VERCEL_GIT_REPO_SLUG}`;
	if (!env.SCORES_TOKEN) throw new No(503, "SCORES_TOKEN is not set");
	return fetch(`https://api.github.com/repos/${repo}/${path}`, {
		method: init.method ?? "GET",
		headers: {
			authorization: `Bearer ${env.SCORES_TOKEN}`,
			accept: "application/vnd.github+json",
			"x-github-api-version": "2022-11-28",
			"user-agent": "score-service"
		},
		body: init.body ? JSON.stringify(init.body) : void 0
	});
}
async function read() {
	const r = await github(`contents/${PATH}?ref=${BRANCH}`);
	if (r.status === 404) return { file: { players: {} } };
	if (!r.ok) throw new No(502, `GitHub said ${r.status}`);
	const f = await r.json();
	return {
		file: JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(f.content.replace(/\s/g, "")), (c) => c.charCodeAt(0)))),
		sha: f.sha
	};
}
async function branch() {
	const main = await github("git/ref/heads/main");
	if (!main.ok) throw new No(502, "no main branch");
	const { object } = await main.json();
	const r = await github("git/refs", {
		method: "POST",
		body: {
			ref: `refs/heads/${BRANCH}`,
			sha: object.sha
		}
	});
	if (!r.ok && r.status !== 422) throw new No(502, `GitHub said ${r.status}`);
}
/** Nobody below the last place shown is kept, so the file never grows without end. */
function trim(f) {
	for (const c of CLASSES) {
		const cut = Object.values(f.players).map((p) => p.best[c] ?? 0).sort((a, b) => b - a)[KEEP] ?? 0;
		for (const p of Object.values(f.players)) if (cut && (p.best[c] ?? 0) <= cut) delete p.best[c];
	}
	for (const [k, p] of Object.entries(f.players)) if (!Object.keys(p.best).length) delete f.players[k];
}
/** Changes the file, and tries again if somebody else got there first. `edit` says whether anything changed. */
async function change(edit) {
	for (let go = 0; go < 6; go++) {
		const { file, sha } = await read(), before = JSON.stringify(file), what = edit(file);
		trim(file);
		if (!what || JSON.stringify(file) === before) return file;
		const text = JSON.stringify(file, null, 1), content = btoa(Array.from(new TextEncoder().encode(text), (b) => String.fromCharCode(b)).join(""));
		const r = await github(`contents/${PATH}`, {
			method: "PUT",
			body: {
				message: `${what} [skip ci]`,
				content,
				branch: BRANCH,
				sha
			}
		});
		if (r.ok) return file;
		if (r.status === 404 && !sha) await branch();
		else if (r.status !== 409 && r.status !== 422) throw new No(502, `GitHub said ${r.status}`);
		await new Promise((d) => setTimeout(d, 120 + Math.random() * 400 * (go + 1)));
	}
	throw new No(503, "busy");
}
var shown = (f) => ({ board: Object.fromEntries(CLASSES.map((c) => [c, Object.entries(f.players).filter(([, p]) => p.best[c]).map(([key, p]) => ({
	key,
	name: p.name,
	score: p.best[c]
})).sort((a, b) => b.score - a.score).slice(0, KEEP)])) });
var fail400 = () => {
	throw new No(400, "not a run");
};
/** Plays the run again with the game's own rules, or the older ones if it was played before they changed. The score is whatever that gives, not what the page claims. */
function check(b) {
	const cls = b.cls, whole = (v, max) => Number.isInteger(v) && v >= 0 && v <= max;
	if (!CLASSES.includes(cls) || !whole(b.seed, 2 ** 32 - 1) || !whole(b.ticks, LONG) || !Array.isArray(b.log) || b.log.length > 6e4 || b.log.length % 2) throw new No(400, "not a run");
	const log = [];
	for (let i = 0, last = 0; i < b.log.length; i += 2) {
		const tick = b.log[i], act = b.log[i + 1];
		if (!whole(tick, LONG) || !whole(act, 5) || tick < last) throw new No(400, "not a run");
		last = tick;
		log.push({
			tick,
			act
		});
	}
	const s = replay(b.seed, log, b.ticks, cls, b.rules === void 0 ? 1 : whole(b.rules, 5) && b.rules > 0 ? b.rules : fail400());
	if (!s.dead) throw new No(400, "that run never ended");
	return {
		cls,
		score: s.score
	};
}
async function GET() {
	try {
		return json(shown((await read()).file), 200, 15);
	} catch (e) {
		return fail(e);
	}
}
async function POST(request) {
	try {
		const raw = await request.text();
		if (raw.length > 6e5) throw new No(413, "too long");
		let b;
		try {
			b = JSON.parse(raw);
		} catch {
			throw new No(400, "not JSON");
		}
		const name = cleanName(b?.name);
		if (!name) throw new No(400, "name");
		if (typeof b.id !== "string" || b.id.length < 30 || b.id.length > 60) throw new No(400, "id");
		const key = Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(b.id))).slice(0, 8), (x) => x.toString(16).padStart(2, "0")).join(""), run = b.cls === void 0 ? null : check(b);
		return json(shown(await change((f) => {
			const old = f.players[key];
			if (!run) {
				if (!old || old.name === name) return null;
				old.name = name;
				return "A new name";
			}
			if (old && (old.best[run.cls] ?? 0) >= run.score && old.name === name) return null;
			const p = f.players[key] = old ?? {
				name,
				best: {},
				at: ""
			};
			p.name = name;
			p.best[run.cls] = Math.max(p.best[run.cls] ?? 0, run.score);
			p.at = (/* @__PURE__ */ new Date()).toISOString().slice(0, 10);
			return `${run.cls}: ${run.score}`;
		})));
	} catch (e) {
		return fail(e);
	}
}
function fail(e) {
	if (e instanceof No) return json({ error: e.message }, e.status);
	console.error(e);
	return json({ error: "broken" }, 500);
}
export { GET, POST, check };
