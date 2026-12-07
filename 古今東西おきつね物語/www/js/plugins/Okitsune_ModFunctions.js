/*:
 * @plugindesc Built for 古今東西おきつね物語.
 * Various custom functions made for Nine-Tailed Okitsune Tale.
 * @author CygnarJake
 */

//=============================================================================
// IIFE
//=============================================================================
(function () {
	'use strict';

	window.Okitsune = window.Okitsune || {};

	//=========================================================================
	// ** Okitsune Dictionary
	//=========================================================================
	{
		const Dictionary = {
			entries: ["やめる", "漢字", "平仮名", "片仮名", "仮名+", "名前+", "おきつね", "おみくじ", "お願い", "くノ一", "なすび", "九尾", "侘び寂び", "俳句", "凶", "分福", "千本", "参道", "古今東西", "可愛い", "和敬静寂", "団子", "城下町", "塾", "変貌", "大吉", "大明神", "天使", "天冠", "天狐", "奉納", "妖力", "妖怪", "妖術", "寺子屋", "小吉", "小槌", "巫女", "布団", "幻影", "幽魂", "弁当", "式神", "御伽", "御神火祭", "忍び", "忍法", "悪霊", "憑依", "手水舎", "押入れ", "掛け軸", "文書", "旅館", "暖簾", "本殿", "殺生石", "温泉", "湯", "爆花", "物語", "犬張子", "狐", "狐狗狸さん", "狗神", "狛犬", "狸", "甘味処", "田", "畳", "白無垢", "祓", "神", "神体", "神具", "神社", "祠", "笛竹", "算盤", "絵馬", "袴", "襖", "賽銭", "賽銭箱", "通りゃんせ", "道具屋", "邪神", "酒", "銭", "陰陽師", "陰陽道", "雪山", "霊魂録", "頂上", "駆星", "鳥居", "鹿", "鹿威し"],

			_buildIndex() {
				const fixedCount = 6;
				const fixed = this.entries.slice(0, fixedCount).map((original, i) => ({
							originalIndex: i,
							original,
							translated: okitsuneTranslateCMD(original)
						}));
				const rest = this.entries.slice(fixedCount).map((original, i) => ({
							originalIndex: i + fixedCount,
							original,
							translated: okitsuneTranslateCMD(original)
						})).sort((a, b) => a.translated.localeCompare(b.translated, 'en', {
							sensitivity: 'base'
						}));
				return fixed.concat(rest);
			},

			getChoiceList() {
				return this._buildIndex().map(entry => entry.translated);
			},

			getOriginalByChoice(index) {
				const entry = this._buildIndex()[index];
				return entry ? entry.original : null;
			}
		};

		Okitsune.Dictionary = Dictionary;
	}

	//=========================================================================
	// ** Decrypter: Multi-version asset compatibility
	//    Accepts either build's encryption key, and remaps assets that the
	//    Chinese build ships under a different filename.
	//=========================================================================
	{
		const fs = require('fs');
		const path = require('path');
		const wwwDir = path.dirname(process.mainModule.filename);

		// ===========================
		// Encryption keys
		// ===========================
		Decrypter._encryptionKeys = [
			'd9b588ffe78772bccacfc02bdf1437e9', // JP / EN
			'e98cfd800a74596dea2c0ccc763d3204' // CN
		].map(k => k.split(/(.{2})/).filter(Boolean));

		Decrypter._activeKeyIndex = 0;

		Decrypter.readEncryptionkey = function () {
			this._encryptionKey = this._encryptionKeys[this._activeKeyIndex];
		};

		Decrypter.isValidDecryptedHeader = function (bytes) {
			const ascii = (offset, length) => String.fromCharCode.apply(null, bytes.subarray(offset, offset + length));
			const isPng = bytes[0] === 0x89 && ascii(1, 3) === 'PNG';
			const isOgg = ascii(0, 4) === 'OggS';
			const isM4a = ascii(4, 4) === 'ftyp';
			return isPng || isOgg || isM4a;
		};

		// Returns the first 16 bytes XORed with whichever key produces a valid
		// file signature, and remembers that key for subsequent assets.
		Decrypter._decryptHeaderBytes = function (original) {
			const keys = this._encryptionKeys;
			const candidate = new Uint8Array(this._headerlength);

			// Last known-good key first, then the rest
			const order = [this._activeKeyIndex];
			for (let i = 0; i < keys.length; i++) {
				if (i !== this._activeKeyIndex)
					order.push(i);
			}

			for (let k = 0; k < order.length; k++) {
				const key = keys[order[k]];
				for (let i = 0; i < this._headerlength; i++) {
					candidate[i] = original[i] ^ parseInt(key[i], 16);
				}
				if (this.isValidDecryptedHeader(candidate)) {
					this._activeKeyIndex = order[k];
					this._encryptionKey = key;
					break;
				}
			}

			return candidate;
		};

		// ===========================
		// Decryption
		// ===========================

		// Whole-file path
		Decrypter.decryptArrayBuffer = function (arrayBuffer) {
			if (!arrayBuffer)
				return null;
			const header = new Uint8Array(arrayBuffer, 0, this._headerlength);

			let i;
			const ref = this.SIGNATURE + this.VER + this.REMAIN;
			const refBytes = new Uint8Array(16);
			for (i = 0; i < this._headerlength; i++) {
				refBytes[i] = parseInt('0x' + ref.substr(i * 2, 2), 16);
			}
			for (i = 0; i < this._headerlength; i++) {
				if (header[i] !== refBytes[i]) {
					throw new Error('Header is wrong');
				}
			}

			arrayBuffer = this.cutArrayHeader(arrayBuffer, Decrypter._headerlength);
			const view = new DataView(arrayBuffer);

			if (arrayBuffer) {
				const original = new Uint8Array(arrayBuffer).slice(0, this._headerlength);
				const candidate = this._decryptHeaderBytes(original);
				for (i = 0; i < this._headerlength; i++)
					view.setUint8(i, candidate[i]);
			}

			return arrayBuffer;
		};

		// Streaming path (AudioStreaming.js)
		// Only the first chunk carries the RPGMV header, the rest pass through.
		Decrypter.decryptUint8Array = function (uint8Array) {
			const ref = this.SIGNATURE + this.VER + this.REMAIN;
			for (let i = 0; i < this._headerlength; i++) {
				if (uint8Array[i] !== parseInt('0x' + ref.substr(i * 2, 2), 16)) {
					return uint8Array;
				}
			}

			uint8Array = new Uint8Array(uint8Array.buffer, this._headerlength);
			uint8Array.set(this._decryptHeaderBytes(uint8Array.slice(0, this._headerlength)), 0);
			return uint8Array;
		};

		// ===========================
		// Filename remap
		//    Key   = filename as the JP/EN versions ship it
		//    Value = filename as the Chinese version ships it
		// ===========================
		const chineseRenamed = new Map([
			['＿k0.rpgmvp', '_k0.rpgmvp'],
			['＿ke.rpgmvp', '_ke.rpgmvp'],
			['＿ke2.rpgmvp', '_ke2.rpgmvp'],
			['＿ki.rpgmvp', '_ki.rpgmvp'],
			['＿ki2.rpgmvp', '_ki2.rpgmvp'],
			['＿wa.rpgmvp', '_wa.rpgmvp'],
			['＿wa2.rpgmvp', '_wa2.rpgmvp'],
			['【hi.rpgmvo', '[hi.rpgmvo'],
			['kokuri_叫び2.rpgmvo', 'kokuri_sakebi2.rpgmvo'],
			['L_★chikagoro.rpgmvo', 'L__chikagoro.rpgmvo'],
			['L_★kimikoso.rpgmvo', 'L__kimikoso.rpgmvo'],
			['L_★ultu.rpgmvo', 'L__ultu.rpgmvo'],
			['MOBU_★oi_nigashitanoka.rpgmvo', 'MOBU__oi_nigashitanoka.rpgmvo'],
			['MOBU_★sokoka.rpgmvo', 'MOBU__sokoka.rpgmvo'],
			['Z_★abunai.rpgmvo', 'Z__abunai.rpgmvo'],
			['Z_★okegagozaimasennka.rpgmvo', 'Z__okegagozaimasennka.rpgmvo'],
			['Z_★watasiha.rpgmvo', 'Z__watasiha.rpgmvo'],
			['【break1】.rpgmvo', '[break1].rpgmvo'],
			['【break2】.rpgmvo', '[break2].rpgmvo'],
			['【break3】.rpgmvo', '[break3].rpgmvo'],
			['【break4】.rpgmvo', '[break4].rpgmvo'],
			['【break5】.rpgmvo', '[break5].rpgmvo'],
			['【break6】.rpgmvo', '[break6].rpgmvo'],
			['【break7】.rpgmvo', '[break7].rpgmvo'],
			['【END】.rpgmvo', '[END].rpgmvo'],
			['【h】se_bukiminoise03.rpgmvo', '[h]se_bukiminoise03.rpgmvo'],
			['【h】se_bukiminoise04.rpgmvo', '[h]se_bukiminoise04.rpgmvo'],
			['【h】se_kiinnoise.rpgmvo', '[h]se_kiinnoise.rpgmvo'],
			['【h】wa.rpgmvo', '[h]wa.rpgmvo'],
			['【izanari】.rpgmvo', '[izanari].rpgmvo'],
			['【izanari】1.rpgmvo', '[izanari]1.rpgmvo'],
			['【izanari】2.rpgmvo', '[izanari]2.rpgmvo'],
			['【tamamo1】.rpgmvo', '[tamamo1].rpgmvo'],
			['【tamamo2】.rpgmvo', '[tamamo2].rpgmvo'],
			['【tamamo3】.rpgmvo', '[tamamo3].rpgmvo'],
			['【tamamo_kohaku】.rpgmvo', '[tamamo_kohaku].rpgmvo'],
			['【tamamo_kohaku2】.rpgmvo', '[tamamo_kohaku2].rpgmvo'],
			['【tamamo_kohaku3】.rpgmvo', '[tamamo_kohaku3].rpgmvo']
		]);

		Decrypter._resolveUrl = function (url) {
			let decoded;
			try {
				decoded = decodeURIComponent(url);
			} catch (_) {
				return url;
			}

			if (fs.existsSync(path.join(wwwDir, decoded)))
				return url;

			const cut = decoded.lastIndexOf('/') + 1;
			const dir = decoded.slice(0, cut);
			const file = decoded.slice(cut);
			const alt = chineseRenamed.get(file);

			if (!alt || !fs.existsSync(path.join(wwwDir, dir + alt)))
				return url;
			return dir + encodeURIComponent(alt);
		};

		const _extToEncryptExt = Decrypter.extToEncryptExt;
		Decrypter.extToEncryptExt = function (url) {
			return Decrypter._resolveUrl(_extToEncryptExt.call(this, url));
		};
	}

	//=========================================================================
	// ** Stationary bounce
	//    Custom bounce action used during Gojinkasai.
	//=========================================================================
	{
		Game_CharacterBase.prototype.stationaryBounce = function (height, duration) {
			if (this.isJumping())
				return;
			const desiredPeak = Math.max(1, height);
			const peak = Math.floor(duration / 2);
			const scale = desiredPeak ** 2 / peak ** 2;
			this._sBounceActive = true;
			this._bounceScale = scale;
			this._jumpPeak = peak;
			this._jumpCount = peak * 2;
			this.refreshBushDepth();
		};

		const _updateJump = Game_CharacterBase.prototype.updateJump;
		Game_CharacterBase.prototype.updateJump = function () {
			if (this._sBounceActive && this._jumpCount > 0) {
				this._jumpCount--;
				this.refreshBushDepth();
				if (this._jumpCount === 0)
					this._sBounceActive = false;
				return;
			}
			_updateJump.call(this);
		};

		const _jumpHeight = Game_CharacterBase.prototype.jumpHeight;
		Game_CharacterBase.prototype.jumpHeight = function () {
			const base = _jumpHeight.call(this);
			return this._sBounceActive ? base * this._bounceScale : base;
		};
	}

	//=========================================================================
	// ** Tile swapping
	//    Example use: $gameMap.swapTile(Tilemap.TILE_ID_A1, fromKind, toKind);
	//=========================================================================
	{
		Game_Map.prototype.applyTileSwap = function (base, fromKind, toKind) {
			const data = this.data(),
			from = base + fromKind * 48,
			to = base + toKind * 48;
			for (let i = 0; i < data.length; i++) {
				const tileId = data[i];
				if (tileId >= from && tileId < from + 48)
					data[i] = tileId - from + to;
			}
		};

		Game_Map.prototype.swapTile = function (base, fromKind, toKind) {
			const swapsByMap = ($gameSystem._tileSwaps = $gameSystem._tileSwaps || {});
			const mapSwaps = (swapsByMap[this.mapId()] = swapsByMap[this.mapId()] || []);
			const alreadyRecorded = mapSwaps.some(([recordedBase, recordedFromKind, recordedToKind]) => recordedBase === base && recordedFromKind === fromKind && recordedToKind === toKind);
			if (!alreadyRecorded)
				mapSwaps.push([base, fromKind, toKind]);
			this.applyTileSwap(base, fromKind, toKind);
			SceneManager._scene._spriteset._tilemap.refresh();
		};

		const _createDisplayObjects = Scene_Map.prototype.createDisplayObjects;
		Scene_Map.prototype.createDisplayObjects = function () {
			const mapSwaps = ($gameSystem._tileSwaps || {})[$gameMap.mapId()] || [];
			mapSwaps.forEach(([base, fromKind, toKind]) => $gameMap.applyTileSwap(base, fromKind, toKind));
			_createDisplayObjects.call(this);
		};
	}

	//=========================================================================
	// ** Screen tint
	//    Example use: $gameScreen.tintSky([4, 0, 10, 0]);
	//    Hyoui day  = [5, -1, -3, 0]
	//    Genei day  = [4, 0, 10, 0]
	//    Henbou day = [-30, -20, 10, 34]
	//=========================================================================
	{
		Game_Screen.prototype.tintSky = function (day) {
			const skyState = $gameSwitches.value(182) + $gameSwitches.value(185) + $gameSwitches.value(302);
			if (skyState === 1) {
				const sunset = [68, -34, -34, 0];
				const tintPercent = 0.25;
				const tintShifts = sunset.map((color, i) => tintPercent * (color - day[i]));
				const sunsetSky = day.map((color, i) => Math.round(color + tintShifts[i]));
				$gameScreen.startTint(sunsetSky, 0);
				return;
			}
			if (skyState === 2) {
				const night = [-50, -50, 6, 102];
				$gameScreen.startTint(night, 0);
				return;
			}
			$gameScreen.startTint(day, 0);
		};
	}
})();

//=============================================================================
// Global functions
//=============================================================================

//=============================================================================
// ** Translation helper
//    General function to translate choice window text using SRD_TranslationEngine.
//=============================================================================
function okitsuneTranslateCMD(text) {
	if (ConfigManager.isDefaultLanguage()) return text;
	const lang = ConfigManager.getLanguage();
	const cmdTable = $dataTranslations['cmd'];
	const entry = cmdTable && cmdTable[text];
	return (entry && entry[lang]) || text;
}

//=============================================================================
// ** Switch-based return value functions
//=============================================================================
function omikujiValues(daikichiValue, shoukichiValue, kyouValue, defaultValue) {
	if ($gameSwitches.value(221)) return daikichiValue;
	if ($gameSwitches.value(222)) return shoukichiValue;
	if ($gameSwitches.value(223)) return kyouValue;
	return defaultValue;
}

function transformationValues(kohakuValue, moniniValue, monimoleValue, tamamoValue) {
	if ($gameSwitches.value(16)) return kohakuValue;
	if ($gameSwitches.value(17)) return moniniValue;
	if ($gameSwitches.value(23)) return monimoleValue;
	return tamamoValue;
}

function languageValue(values) {
	const value = values[ConfigManager.getLanguage()];
	return value == null ? values['日本語'] : value;
}

//=============================================================================
// ** Custom patrol functions
//=============================================================================

// Patrol between tiles with region IDs set as 2, 4, 6, 8 on the map.
// Example usage, called from custom route of a monini: regionPatrol(this, true);
function regionPatrol(mamono, reverseAllowed) {
	const region = mamono.regionId();
	if (region)
		mamono._RegionDir = region; // Always start on 2, 4, 6 or 8.
	if (mamono._InverseDir == null) {
		mamono._InverseDir = reverseAllowed && Math.random() < 0.5;
	}
	if (mamono._InverseDir) {
		mamono.moveStraight({2: 4, 4: 8, 8: 6, 6: 2}[mamono._RegionDir]);
	} else {
		mamono.moveStraight(mamono._RegionDir);
	}
}

// Patrol a path between designated corner tiles.
// Example usage, called from custom route of a monimole: tilePatrol(this, [[25,53], [21,53], [21,58]]);
function tilePatrol(mamono, cornerTiles) {
	if (mamono._target == null)
		mamono._target = 0;
	if (mamono._path === undefined) {
		const path = [];
		// Forward traversal
		for (let i = 0; i < cornerTiles.length - 1; i++) {
			const [x1, y1] = cornerTiles[i];
			const [x2, y2] = cornerTiles[i + 1];
			const [dx, dy] = [x2 - x1, y2 - y1];
			const steps = Math.abs(dx || dy);
			const stepX = Math.sign(dx);
			const stepY = Math.sign(dy);
			for (let s = 0; s < steps; s++)
				path.push([x1 + stepX * s, y1 + stepY * s]);
		}
		// Endpoint
		path.push(cornerTiles[cornerTiles.length - 1]);
		// Reverse traversal
		for (let i = path.length - 2; i > 0; i--) {
			path.push(path[i]);
		}
		mamono._path = path;
	}
	const target = mamono._path[mamono._target];
	mamono.moveStraight(mamono.findDirectionTo(target[0], target[1]));
	if (mamono.x === target[0] && mamono.y === target[1])
		mamono._target = (mamono._target + 1) % mamono._path.length;
}

//=============================================================================
// ** Dirt reset
//	  Resets all dirt tiles that Kohaku can dig.
//    Called from page 2 of Chiharu whenever the player draws a new omikuji fortune.
//    Use this script to recalculate var 114 for all dig tiles in the game (minimized):
		/*
		const fs=require('fs'),path=require('path');const dataDir=path.join(path.dirname(process.mainModule.filename),'data');const eventName='掘る';const dirtTiles={};$dataMapInfos.forEach(info=>{if(!info)return;const file=path.join(dataDir,'Map'+info.id.padZero(3)+'.json');const map=JSON.parse(fs.readFileSync(file,'utf8'));const ids=map.events.filter(ev=>ev&&ev.name===eventName).map(ev=>ev.id);if(ids.length>0)dirtTiles[info.id]=ids;});console.log(JSON.stringify(dirtTiles));
		*/
//=============================================================================
function resetDirt() {
	const dirtTiles = {
		16: [121, 179, 180, 181, 213, 214, 215, 225, 226, 227, 228, 230, 231, 232, 233],
		18: [180, 186, 187, 199, 200, 201, 202, 203],
		24: [42, 50, 51, 52, 53],
		25: [18, 45, 55, 56, 57, 58],
		28: [96, 97, 98, 99, 100, 101, 102, 104, 105, 106, 107, 108, 109, 111, 112, 113, 114, 118, 124],
		29: [3, 9, 11],
		30: [36, 55, 72, 73, 89],
		31: [19, 21, 22, 38, 67, 68, 69, 70, 71, 74, 80, 81, 82, 83, 84, 85, 86, 87, 88, 89, 90, 91, 92, 93, 94, 95, 96, 97],
		33: [50, 51, 52]
	};
	if ($gameSwitches.value(219)) dirtTiles[29].push(15);	// 掘る（狸占より）becomes normal tile after sealing Risen.
	if ($gameSwitches.value(369)) {							// Key item tiles (sake, jar, treasure, brooch) become normal tiles after Final Cave.
		const keyItemTiles = {16:291, 24:46, 30:110, 33:49};
		for (const MapId in keyItemTiles) dirtTiles[MapId].push(keyItemTiles[MapId]);
	}

	for (const [MapId, events] of Object.entries(dirtTiles)) {
	  for (const EventId of events) $gameSelfSwitches.setValue([MapId, EventId, 'D'], false);
	}
}

//=============================================================================
// ** Battle reward
//    Example usage: battleReward(this.character(0));
//=============================================================================
function battleReward(targetEvent) {
	const mapId = $gameMap.mapId();
	const {id: eventId, name} = targetEvent.event();
	switch (name) {
	case 'モニニ':
		if ($gameSelfSwitches.value([mapId, eventId, 'B'])) {
			AudioManager.playSe({name: 'Item3', volume: 50, pitch: 100});
			$gameParty.gainItem($dataItems[5], 1);
		} else {
			AudioManager.playSe({name: 'KANE2', volume: 50, pitch: 100});
			$gameParty.gainGold(1);
		}
		targetEvent.locate(0, 0);
		targetEvent.erase();
		break;
	case 'モニモル':
		if ($gameSelfSwitches.value([mapId, eventId, 'B'])) {
			AudioManager.playSe({name: 'Item3', volume: 50, pitch: 100});
			$gameParty.gainItem($dataItems[11], 1);
		} else {
			AudioManager.playSe({name: 'KANE2', volume: 50, pitch: 100});
			$gameParty.gainGold(1);
		}
		targetEvent.locate(0, 0);
		targetEvent.erase();
		break;
	case '小吉':
		AudioManager.playSe({name: 'KANE2', volume: 40, pitch: 100});
		$gameParty.gainGold(10);
		targetEvent.locate(0, 0);
		targetEvent.erase();
		break;
	case '高原ナス':
		AudioManager.playSe({name: 'KANE2', volume: 50, pitch: 100});
		$gameParty.gainGold(1);
		$gameSelfSwitches.setValue([mapId, eventId, 'C'], true);
		break;
	case 'かぼちゃ':
		AudioManager.playSe({name: 'KANE2', volume: 50, pitch: 100});
		$gameParty.gainGold(10);
		$gameSelfSwitches.setValue([mapId, eventId, 'C'], true);
		break;
	case 'キノコ':
		AudioManager.playSe({name: 'KANE2', volume: 50, pitch: 100});
		$gameParty.gainGold(10);
		$gameSelfSwitches.setValue([mapId, eventId, 'C'], true);
		break;
	case '金岩':
		AudioManager.playSe({name: 'KANE2', volume: 30, pitch: 100});
		$gameParty.gainGold(10);
		$gameSelfSwitches.setValue([mapId, eventId, 'D'], true);
		break;
	case '岩(小)':
		AudioManager.playSe({name: 'KANE2',volume: 30,pitch: 100});
		$gameParty.gainGold(10);
		$gameSelfSwitches.setValue([mapId, eventId, 'D'], true);
		break;
	}
}

//=============================================================================
// ** Risen boss battle helper functions
//=============================================================================
function copyKohakuIsCollide() {
	return !$gameSwitches.value(6) && [$gameMap.event(54), $gamePlayer].some(e => e.isCollidedWithCharacters($gameMap.roundXWithDirection(e.x, e.direction()), $gameMap.roundYWithDirection(e.y, e.direction())));
}

function copyKohakuAI(copy) {
	const left = Input.isPressed('left');
	const right = Input.isPressed('right');
	const down = Input.isPressed('down');
	const up = Input.isPressed('up');

	const horizontal = left !== right;
	const vertical = down !== up;

	if (horizontal && vertical) {
		copy.moveDiagonally(left ? 6 : 4, down ? 8 : 2);
	} else if (horizontal) {
		copy.moveStraight(left ? 6 : 4);
	} else if (vertical) {
		copy.moveStraight(down ? 8 : 2);
	}
}

function risenFinalEventsErased() {
	return [24, 50, 51, 52, 53].every(id => $gameMap.event(id)._erased);
}

function risenBossMonimole(monimole) {
	const region = monimole.regionId();
	if (region - 10 > 0)
		monimole._RegionDir = region - 10;
	if (monimole.isCollidedWithCharacters($gameMap.roundXWithDirection(monimole.x, monimole._RegionDir), monimole.y)) {
		$gameMap.event(54).turnTowardCharacter(monimole);
		$gameVariables.setValue(27, monimole._eventId);
		$gameTemp.reserveCommonEvent(54);
	}
	monimole.moveStraight(monimole._RegionDir);
}

function risenBossMonini(monini) {
	const region = monini.regionId();
	if ([4, 6].includes(region)) monini._RegionDir = region;
	monini.moveStraight($gameVariables.value(44) ? {4: 6, 6: 4}[monini._RegionDir] : monini._RegionDir);
}

//=============================================================================
// ** Miscellaneous
//=============================================================================

// Durstenfeld shuffle (Source - https://stackoverflow.com/a/12646864)
function shuffleArray(array) {
	for (let i = array.length - 1; i > 0; i--) {
		const j = Math.randomInt(i + 1);
		[array[i], array[j]] = [array[j], array[i]];
	}
	return array;
}