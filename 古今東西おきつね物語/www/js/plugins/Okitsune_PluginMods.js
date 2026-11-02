/*:
 * @plugindesc Built for 古今東西おきつね物語.
 * Contains a number of patches/addons for other plugin functions.
 * @author CygnarJake
 *
 * @help
 * Patches made for plugins that Nine-Tailed Okitsune Tale uses.
 * Some modifications may be present in the actual files of the below plugins.
 * Said modifications should be marked with "OKITSUNE" where they are present.
 */
(function () {
	'use strict';

	//=========================================================================
	// ** Shared data
	//    Language-keyed values used by more than one section below.
	//=========================================================================

	const languageFonts = {
		'日本語': 'GameFont_2',
		'English': 'GameFont_2',
		'Español': 'GameFont_4',
		'Português': 'GameFont_4',
		'한국어': 'GameFont_3',
		'简体中文': 'GameFont'
	};
	const fontForLanguage = (language) => languageFonts[language] || 'GameFont';

	//=========================================================================
	// ** YEP_CoreEngine
	//    Change to vanilla inventory item count visuals.
	//    Add Boolean tag to halt/resume all event updates.
	//=========================================================================
	{
		// More similar to vanilla, but with different quantity symbol
		const quantitySymbol = '\xD7';
		Window_ItemList.prototype.numberWidth = function () {
			return this.textWidth(quantitySymbol + '000');
		};
		Window_ItemList.prototype.drawItemNumber = function (item, x, y, width) {
			if (this.needsNumber()) {
				this.drawText(quantitySymbol, x, y, width - this.textWidth('00'), 'right');
				this.drawText($gameParty.numItems(item), x, y, width, 'right');
			}
		};

		// Use a freeze trigger rather than blanking it and redefining it in common events every time.
		const _updateEvents = Game_Map.prototype.updateEvents;
		Game_Map.prototype.updateEvents = function () {
			if ($gameTemp._freezeMap)
				return;
			_updateEvents.call(this);
		};
	}

	//=========================================================================
	// ** KMS_AreaEvent & NearEventSensor
	//    Make balloon sensor range respect expanded trigger area.
	//=========================================================================
	{
		const _isVeryNearThePlayer = Game_Event.prototype.isVeryNearThePlayer;
		Game_Event.prototype.isVeryNearThePlayer = function () {
			if (this.getEventTriggerArea) {
				const area = this.getEventTriggerArea();
				const px = $gamePlayer.x;
				const py = $gamePlayer.y;
				const inArea = px >= area.x && px < area.x + area.width && py >= area.y && py < area.y + area.height;
				if (inArea)
					return true;
			}
			return _isVeryNearThePlayer.call(this);
		};
	}

	//=========================================================================
	// ** MessageWindowHidden
	//    Let additional keys unhide text boxes.
	//=========================================================================
	{
		const extraKeys = ['up', 'down', 'left', 'right', 'escape'];
		const _isTriggeredHidden = Window_Message.prototype.isTriggeredHidden;
		Window_Message.prototype.isTriggeredHidden = function () {
			if (_isTriggeredHidden.call(this)) return true;

			// Unhide message window with extraKeys (arrow keys + Escape)
			return this.isHidden() && extraKeys.some(key => Input.isTriggered(key));
		};
	}

	//=========================================================================
	// ** SceneGlossary
	//    Language-specific description tags.
	//    Source language:     <SG説明:...> / <SGDescription:...>
	//    Translation example: <SG説明_Português:...> <SGDescription_Português:...>
	//    The suffix matches ConfigManager.getLanguage() from SRD_TranslationEngine.
	//=========================================================================
	{
		const _getDescription = Window_Glossary.prototype.getDescription;
		Window_Glossary.prototype.getDescription = function (index) {
			const lang = ConfigManager.getLanguage();
			const translatedDescription = this.getMetaContents([`説明_${lang}`, `Description_${lang}`], index);
			if (translatedDescription)
				return translatedDescription;
			return _getDescription.call(this, index);
		};

		Game_Party.prototype.isSameGlossaryType = function (item) {
			return true;
		};
	}

	//___________________________
	// * Replaced "typeof TranslationManager !== 'undefined'" checks in "Scene_Glossary.prototype.updateHelp" and "Window_Glossary.prototype.drawItemText" with simply "(false)" as I was getting issues with the function not being defined.

	//=========================================================================
	// ** TitleImageChange and TitleCall
	//    Use language-specific sound effects at the title.
	//    Most recently saved-to file is given title screen progress image priority.
	//=========================================================================
	{
		const titleLangInfo = {
			'日本語': ['title_02', 'title_03', 'title_04', 'title_05', 'title_06', 'Title_kokuri', 'Title_kokuri2', 'Title_kokuri3'],
			'English': ['title_kohaku', 'title_kohaku', 'title_monini'],
			'Español': ['title_kohaku', 'title_kohaku', 'title_monini'],
			'Português': ['title_kohaku', 'title_kohaku', 'title_monini'],
			'한국어': ['title_kohaku', 'title_kohaku', 'title_monini'],
			'简体中文': ['Okitune_CN']
		};

		// TitleCall SE Override
		const {volume, pitch, pan, delay} = PluginManager.parameters('TitleCall');
		Scene_Title.prototype.playTitleCall = function () {
			if (this.isReturnToTitle && this.isReturnToTitle())
				return;
			//console.log(tcParam);
			const lang = ConfigManager.getLanguage();
			const seArray = titleLangInfo[lang];
			const titleSeName = seArray[Math.randomInt(seArray.length)];
			const titleScreenSE = {name: titleSeName, volume: volume, pitch: pitch, pan: pan};
			setTimeout(AudioManager.playSe.bind(AudioManager, titleScreenSE), delay);
		};

		// Make newest savefile timestamp take priority (TitleImageChange)
		DataManager._compareOrderForGradeVariable = function (a, b) {
			if (!a) return 1;
			if (!b) return -1;
			return (b.timestamp || 0) - (a.timestamp || 0);
		};
	}

	//=========================================================================
	// ** SRD_TranslationEngine
	//    Additional logic for applying language-specific currency units and fonts.
	//    Additional logic for using player's Steam UI language as the default language.
	//=========================================================================
	{
		// ===========================
		// Language Font Application (and currency)
		// ===========================
		const currencyUnits = {
			'日本語': '銭',
			'English': 'SEN',
			'Español': 'SEN',
			'Português': 'SEN',
			'한국어': '전',
			'简体中文': '钱'
		};

		Game_System.prototype.applyLanguageFont = function () {
			const lang = ConfigManager.getLanguage();
			const yanflyParam = Yanfly && Yanfly.Param;
			const font = fontForLanguage(lang);
			if (yanflyParam)
				yanflyParam.DefaultFont = font;
			this.setMessageFontName(font);
			$dataSystem.currencyUnit = currencyUnits[lang]; // $dataSystem not included in translatableDatas in SRD_TranslationEngine. This is the easiest place for now.
		};

		// Hooks for applying language-specified font
		const _Game_System_initialize = Game_System.prototype.initialize;
		Game_System.prototype.initialize = function () {
			_Game_System_initialize.call(this);
			this.applyLanguageFont();
		};

		const _extractSaveContents = DataManager.extractSaveContents;
		DataManager.extractSaveContents = function (contents) {
			_extractSaveContents.call(this, contents);
			if ($gameSystem && $gameSystem.applyLanguageFont)
				$gameSystem.applyLanguageFont();
		};

		// ===========================
		// Steam Language Detection
		// ===========================
		// https://partner.steamgames.com/doc/store/localization/languages
		const steamLanguageMap = {
			japanese: '日本語',
			english: 'English',
			spanish: 'Español',
			latam: 'Español',
			portuguese: 'Português',
			brazilian: 'Português',
			koreana: '한국어',
			schinese: '简体中文'
		};

		const _applyData = ConfigManager.applyData;
		ConfigManager.applyData = function (config) {
			_applyData.apply(this, arguments);
			if (config && config.language !== undefined)
				return;
			if (typeof OrangeGreenworks === 'undefined' || typeof OrangeGreenworks.getGameLanguage !== 'function')
				return;

			const mappedLangFromSteam = steamLanguageMap[OrangeGreenworks.getGameLanguage()];
			if (!mappedLangFromSteam)
				return;

			const srdLangs = SRD.TranslationEngine.languages;
			if (srdLangs.includes(mappedLangFromSteam)) {
				this.language = srdLangs.indexOf(mappedLangFromSteam) + 1;
			} else if (mappedLangFromSteam === SRD.TranslationEngine.sourceName) {
				this.language = 0;
			}
		};
	}

	//___________________________
	// * Commented out several console.log calls.
	// * Added applyLanguageFont() and invalidateImageCache() [from Okitsune_Outfits] into Object.defineProperty(ConfigManager, 'language', {set:...}); so that those functions always run when the language is configured.
	// * Commented out the ImageManager.loadBitmap as I found it buggy and I use my own version in Okitsune_Outfits.js.
	// * Added an addition condition to the Bitmap.prototype.drawText override, "&& text.length > 1" as individual characters being checked for custom translations was undesired.

	//=========================================================================
	// ** SRD_TimerUpgrade
	//    Adjustment to the timer's draw layer and visibility based on omikuji.
	//=========================================================================
	{
		const invisibleTimerSwitchID = 11; // ON = the timer should be invisible

		const _createTimer = Scene_Base.prototype.createTimer;
		Scene_Base.prototype.createTimer = function () {
			_createTimer.call(this);
			if (!this._timerSprite)
				return;

			// Initial visibility
			this._timerSprite.visible = !$gameSwitches.value(invisibleTimerSwitchID);

			// Correct layer
			if (this._spriteset) {
				const spriteset = this._spriteset;
				for (let i = spriteset.children.length - 1; i >= 0; i--) {
					if (spriteset.children[i]instanceof Sprite_Timer)
						spriteset.removeChildAt(i);
				}

				if (this.children.includes(this._timerSprite))
					this.removeChild(this._timerSprite);

				spriteset.addChildAt(this._timerSprite, 1);
			}
		};

		// Maintain intended visibility
		const _updateVisibility = Sprite_Timer.prototype.updateVisibility;
		Sprite_Timer.prototype.updateVisibility = function () {
			_updateVisibility.call(this); // Uses this.opacity, does not touch this.visible
			this.visible = !$gameSwitches.value(invisibleTimerSwitchID);
		};
	}

	//___________________________
	// * Altered Sprite_Timer.prototype.createLabel and Sprite_Timer.prototype.createBitmap to use "Yanfly.Param.DefaultFont" for fontFace, and "omikujiValues('#ED6A76', '#8AEF75', '#8DAAF4', _.color)" for textColor.
	// * Altered Sprite_Timer.prototype.timerText to customize timer format for revised omikuji system.

	//=========================================================================
	// ** SRD_WindowUpgrade
	//    Make 'cancel' button exit the choice menu.
	//=========================================================================
	{
		Window_ChoiceBase.prototype.isCancelEnabled = function () {
			return true;
		};
		Window_ChoiceBase.prototype.processCancel = function () {
			SoundManager.playCancel();
			this.deactivate();
			this.close();
		};
	}

	//___________________________
	// * Editted the main plugin file fix an issue where an extra space was appended to the last entry of choice windows.
	// * Manually set choice window width within the main plugin file, overwriting logic that set it up. Temporary for now.

	//=========================================================================
	// ** YEP_SaveCore
	//    Visual customizations for the save menu and specalized logic for files beyond 7.
	//=========================================================================
	{
		// ===========================
		// Save info window
		// ===========================

		// Draw the gold icon in the gold window of the save slot menu.
		Window_SaveInfo.prototype.drawGoldCount = function (dx, dy, dw) {
			const goldIcon = this.convertEscapeCharacters(Yanfly.Param.SaveVocabGoldCount); // \I[1]
			const gold = Yanfly.Util.toGroup(this._saveContents.party._gold);
			const labelWidth = this.textWidthEx(goldIcon);
			this.drawTextEx(goldIcon, dx, dy);
			this.changeTextColor(this.normalColor());
			this.drawText(gold, dx, dy, dw - labelWidth - 4, 'right');
		};

		// Objectives have been stored in new actor states for ease of translation with SRD_TranslationEngine.
		// Valid states are 11 and up, they are marked by using icon 33 (lightbulb)
		Window_SaveInfo.prototype.drawState = function (pos, dx, dy, dw) {
			const kohakuStates = this._saveContents.actors._data[1]._states;
			const state = kohakuStates.map(id => $dataStates[id]).find(s => s.iconIndex === 33);
			this.drawText(state ? state.name : '-', dx, dy, dw, 'center');
		};

		// ===========================
		// Slot background customization
		// saveColors:   background fill color per save slot (1-7).
		// saveImages:   images to show from /img/pictures/ per slot (1-7).
		// imageOpacity: how transparent the save background images are (0-255).
		// cropRatio:    what % of image width to display (0.0-1.0).
		// colorWidth:   how many pixels wide the background color fill should be.
		// ===========================
		const saveColors = ['#D5C8D4', '#EDBADB', '#FFE693', '#C24F5C', '#C9CCAF', '#A3AABA', '#DFF3F2'];
		const saveImages = ['save1', 'save2', 'save3', 'save4', 'save5', 'save6', 'save7'];
		const imageOpacity = 220;
		const cropRatio = 0.755;
		const colorWidth = 774;

		const _refresh = Window_SaveInfo.prototype.refresh;
		Window_SaveInfo.prototype.refresh = function () {
			this._prepareSlotBackground();
			_refresh.call(this);
		};

		Window_SaveInfo.prototype._prepareSlotBackground = function () {
			const slot = (this.savefileId() - 1) % 7;
			if (!this._okitsuneSaveBackground) {
				this._okitsuneSaveBackground = new Bitmap(this.width, this.height);
				this._windowBackSprite.bitmap = this._okitsuneSaveBackground;
			}
			this._okitsuneSaveBackground.clear();
			const color = saveColors[slot];
			const image = saveImages[slot];
			this._okitsuneSaveBackground.fillRect(0, 0, colorWidth, this.height, color);
			const bitmap = ImageManager.loadPicture(image);
			bitmap.addLoadListener(() => {
				if (!this._okitsuneSaveBackground)
					return;
				const cropped = Math.floor(bitmap.width * cropRatio);
				this._okitsuneSaveBackground.paintOpacity = imageOpacity;
				this._okitsuneSaveBackground.blt(bitmap, 0, 0, cropped, bitmap.height, 0, 0);
				this._okitsuneSaveBackground.paintOpacity = 255;
			});
		};

		// ===========================
		// Dynamic save file count
		// Up to 99 files allowed, but past 7, all lower files must be filled.
		// ===========================
		const maxSaves = 99;
		const minSaves = 7; // Yanfly.Param.SaveMaxFiles

		DataManager._dynamicMaxSaveFiles = null;
		DataManager.maxSavefiles = function () {
			if (!this._dynamicMaxSaveFiles) {
				let nonEmpty = 0;
				let highest = 0;
				for (let file = 1; file <= maxSaves; file++) {
					if (StorageManager.exists(file)) {
						nonEmpty++;
						highest = file;
					}
				}
				if (SceneManager._scene instanceof Scene_Load) {
					this._dynamicMaxSaveFiles = highest.clamp(minSaves, maxSaves);
				} else {
					const slot = Math.max(nonEmpty + 1, highest);
					this._dynamicMaxSaveFiles = slot.clamp(minSaves, maxSaves);
				}
			}
			return this._dynamicMaxSaveFiles;
		};

		// Wipe dynamicMaxSaveFiles on file save, erase and create so that it's recalculated:
		const clearFileWindowCache = (scene) => {
			scene._actionWindow._currentFile = -1;
			scene._infoWindow._currentFile = -1;
		};
		// Move cursor back up if the selected slot is no longer accessible.
		const clampListSelection = (listWindow) => {
			listWindow.select(Math.min(listWindow.index(), listWindow.maxItems() - 1, maxSaves - 1));
		};

		// Set game variable 94 to saved-to file id.
		const _onSaveSuccess = Scene_File.prototype.onSaveSuccess;
		Scene_File.prototype.onSaveSuccess = function () {
			DataManager._dynamicMaxSaveFiles = null;
			$gameVariables.setValue(94, this.savefileId());
			_onSaveSuccess.call(this);
			clearFileWindowCache(this);
			this._listWindow.refresh();
		};

		const _performActionDelete = Scene_File.prototype.performActionDelete;
		Scene_File.prototype.performActionDelete = function () {
			_performActionDelete.call(this);
			DataManager._dynamicMaxSaveFiles = null;
			DataManager._globalInfo = null;
			DataManager._globalInfoPruned = false;
			clearFileWindowCache(this);
			this._listWindow.refresh();
			clampListSelection(this._listWindow);
			if (SceneManager._scene instanceof Scene_Load && !DataManager.isAnySavefileExists())
				SceneManager.goto(Scene_Title);
		};

		const _Scene_File_create = Scene_File.prototype.create;
		Scene_File.prototype.create = function () {
			DataManager._dynamicMaxSaveFiles = null;
			_Scene_File_create.call(this);
			clampListSelection(this._listWindow);
		};

		// ===========================
		// Storage
		// ===========================

		// rpgsave.bak files aren't used, disable them
		StorageManager.backup = function () {};

		// If no actual save files exist, wipe it from StorageManager
		const _loadGlobalInfo = DataManager.loadGlobalInfo;
		DataManager.loadGlobalInfo = function () {
			const info = _loadGlobalInfo.call(this);
			const maxValidSlot = this.maxSavefiles() + 1;
			const slicedInfo = info.slice(0, maxValidSlot);
			StorageManager.save(0, JSON.stringify(slicedInfo));
			return slicedInfo;
		};
	}

	//___________________________
	// * Editted the main plugin file in some places, load preferences and changes.
	// * State [n] is now a valid entry in Data Columns. Returns name of state affecting Kohaku if its icon is 33.

	//=========================================================================
	// ** YEP_X_MessageBacklog
	//    Added logic to correctly render new escape sequences,
	//    draw 'save[n]' background pictures, and toggle more sensibly.
	//=========================================================================
	{
		const backlogButton = Yanfly.Param.MsgBacklogKeyButton;
		const getMessageWindow = () => SceneManager._scene._messageWindow;

		// ===========================
		// Backlog key lock
		// After the log opens or closes, the key must be released before it can
		// trigger again, so holding it down doesn't rapidly toggle the log.
		// ===========================
		let waitingForRelease = false;
		let lockedFrame = -1;

		const lockBacklogKey = () => {
			waitingForRelease = true;
			lockedFrame = Graphics.frameCount;
		};

		// Physical keyboard state
		const heldKeys = {};
		document.addEventListener('keydown', (event) => {
			const buttonName = Input.keyMapper[event.keyCode];
			if (buttonName)
				heldKeys[buttonName] = true;
		});
		document.addEventListener('keyup', (event) => {
			const buttonName = Input.keyMapper[event.keyCode];
			if (buttonName)
				heldKeys[buttonName] = false;
		});
		window.addEventListener('blur', () => {
			for (const buttonName in heldKeys)
				heldKeys[buttonName] = false;
		});

		const _isTriggered = Input.isTriggered;
		Input.isTriggered = function (buttonName) {
			if (waitingForRelease && buttonName === backlogButton) {
				// Input.clear() makes isPressed false for the rest of the lock frame, so skip it.
				const stillHeld = heldKeys[buttonName] || this.isPressed(buttonName);
				if (Graphics.frameCount === lockedFrame || stillHeld)
					return false;
				waitingForRelease = false;
			}
			return _isTriggered.call(this, buttonName);
		};

		// ===========================
		// Background picture
		// ===========================
		const _initialize = Window_MessageBacklog.prototype.initialize;
		Window_MessageBacklog.prototype.initialize = function () {
			_initialize.call(this);
			this._okitsunePicture = new Sprite();
			this._okitsunePicture.visible = false;
			this.addChildAt(this._okitsunePicture, 0); // behind the dim
		};

		// ===========================
		// Opening and closing
		// ===========================
		const _fullActivate = Window_MessageBacklog.prototype.fullActivate;
		Window_MessageBacklog.prototype.fullActivate = function () {
			this._okitsuneOpenedDuringPause = getMessageWindow().pause;
			_fullActivate.call(this);
			const saveNumber = (DataManager.lastAccessedSavefileId() - 1) % 7 + 1;
			this._okitsunePicture.bitmap = ImageManager.loadPicture(`save${saveNumber}`, 0);
			this._okitsunePicture.opacity = Yanfly.Param.MsgBacklogPicOpacity;
			this._okitsunePicture.visible = true;
			lockBacklogKey();
		};

		const _fullDeactivate = Window_MessageBacklog.prototype.fullDeactivate;
		Window_MessageBacklog.prototype.fullDeactivate = function () {
			_fullDeactivate.call(this);
			this._okitsunePicture.visible = false;
			if (this._okitsuneOpenedDuringPause) {
				if (typeof $gameMessage.clearAlignLast === 'function')
					$gameMessage.clearAlignLast();
				if ($gameMessage._align)
					$gameMessage._align = [];
			}
			this._okitsuneOpenedDuringPause = false;
			const messageWindow = getMessageWindow();
			if (!messageWindow.isAnySubWindowActive())
				messageWindow.activate();
			Input.clear();
			TouchInput.clear();
			lockBacklogKey();
		};

		// ===========================
		// Input handling
		// ===========================
		Window_MessageBacklog.prototype.processHandling = function () {
			if (!this.isOpenAndActive())
				return;
			if (Input.isTriggered(backlogButton)) {
				this.processCancel();
				return;
			}
			Window_Command.prototype.processHandling.call(this);
		};

		// Disable PageUp in all selectable windows.
		Window_Selectable.prototype.processPageup = function () {};
		Window_Selectable.prototype.cursorPageup = function () {};

		// ===========================
		// Text cleanup
		// ===========================
		const _removeMessageBoxOnlyCodes = Window_MessageBacklog.prototype.removeMessageBoxOnlyCodes;
		Window_MessageBacklog.prototype.removeMessageBoxOnlyCodes = function (text) {
			text = _removeMessageBoxOnlyCodes.call(this, text);
			text = text.replace(/\\SE?\[[^\]]*]/gi, '');
			return text.split('\n').map(line => line.trim()).join('\n');
		};

		// ===========================
		// Backlog storage: prefix each line with the current language's font
		// ===========================
		const _addMessageBacklog = Game_System.prototype.addMessageBacklog;
		Game_System.prototype.addMessageBacklog = function (text) {
			const fontName = fontForLanguage(ConfigManager.getLanguage());
			const lines = this.convertMessageBacklogText(text).split('\n');
			const prefixedLines = lines.map(line => line ? `\\fn<${fontName}>${line}` : line);
			_addMessageBacklog.call(this, prefixedLines.join('\n'));
		};
	}

	//=========================================================================
	// ** RS_MessageAlign
	//    \TA[1] support in Show Choices to center text.
	//=========================================================================
	{
		const centerTag = '\\TA[1]';

		Window_ChoiceList.prototype.drawItem = function (index) {
			const rect = this.itemRectForText(index);
			let text = this.commandName(index);
			let x = rect.x;
			if (text.startsWith(centerTag)) {
				text = text.slice(centerTag.length);
				x += Math.max(0, rect.width - this.textWidthEx(text)) / 2;
			}
			this.changePaintOpacity(this.isCommandEnabled(index));
			this.drawTextEx(text, x, rect.y);
		};
	}

	//___________________________
	// * Added and update to 'text' in the "Window_Base.prototype.drawTextEx" function in the main plugin file so that SRD Translation Engine translates it.

	//=========================================================================
	// ** MOG_Footsteps
	//    Changes to make added footstep mechanic in Kosen's battle function more easily.
	//=========================================================================
	{
		const reverseInputSwitchId = 105;

		// ===========================
		// Scene_Item logic (mimic CE 213)
		// ===========================
		const _Scene_Item_create = Scene_Item.prototype.create;
		Scene_Item.prototype.create = function () {
			_Scene_Item_create.call(this);
			const storedKeyMapper = $gameVariables.value(99);
			if (storedKeyMapper)
				Input.keyMapper = JSON.parse(JSON.stringify(storedKeyMapper));
			const storedGamepadMapper = $gameVariables.value(100);
			if (storedGamepadMapper)
				Input.gamepadMapper = JSON.parse(JSON.stringify(storedGamepadMapper));
			['left', 'right', 'up', 'down'].forEach(dir => Input._currentState[dir] = false);
			$gameSwitches.setValue(reverseInputSwitchId, false);
		};

		// ===========================
		// MOG_Footsteps extension
		// ===========================
		const noFootstepActors = [5, 6, 7];
		const hyoiRegionId = reverseInputSwitchId;
		const hyoiStepVar = 119;

		const _createFootSteps = FootStepsSprites.prototype.createFootSteps;
		FootStepsSprites.prototype.createFootSteps = function () {
			_createFootSteps.call(this);
			const step = this._footsprites[this._footsprites.length - 1];
			if (!step) return;

			// Actors that should not leave footsteps
			const actor = this._character.actor && this._character.actor();
			if (actor && noFootstepActors.includes(actor.actorId())) {
				step.opacity = 0;
				return;
			}

			// Hyoi Pass 2 special logic
			if ($gameMap.mapId() === 18) {
				const isPlayer = this._character === $gamePlayer;
				const inRegion = $gamePlayer.regionId() === hyoiRegionId;
				const reversed = $gameSwitches.value(reverseInputSwitchId);
				if (isPlayer && inRegion && reversed) {
					const maxSteps = Math.max(10, $gameVariables.value(hyoiStepVar));
					const ratio = $gameParty.steps() / maxSteps;
					const redOpacity = Math.min(1, Math.max(0, ratio));
					step.setColorTone([255 * redOpacity, 0, 0, 0]);
				} else {
					step.opacity = 0;
				}
			}
		};

		// Overwrite, only increase steps while reversed.
		Game_Party.prototype.increaseSteps = function () {
			if ($gameSwitches.value(reverseInputSwitchId))
				this._steps++;
		};
	}

	//=========================================================================
	// ** List of other plugins with modifications to them not already mentioned in this assistance plugin
	//=========================================================================
	/*
	 * Community_Basic - Commented out "SceneManager.preferableRendererType" function.
	 * DTextPicture - Commented out a portion of the "Game_Screen.prototype.setDTextPicture" function in the main plugin file.
	 * Mano_InputConfig - Many changes, mainly support for more keyboard layouts and text corrections.
	 * OrangeGreenworks - Switched './greenworks' to './js/libs/greenworks' on line 111 to match Archeia's path.
	 * ParticleEmitter - Changed ImageManager.loadParticle to use the weather img folder rather than needing a new folder called 'particles'.
	 * Torigoya_EasyStaffRoll - Expanded to be able to create multiple staff rolls based on SRD's ConfigManager.getLanguage(). Has font selection logic within the file that would need to be editted if new languages are added.
	 * YEP_X_CoreUpdatesOpt - commented out some decrypter and ImageManager.isReady overwrites due to conflicts and crashes.
	 * YEP_RegionRestrictions - Commented out "if (this.isThrough()) return false;" in both isEventRegionForbid and isPlayerRegionForbid to mimic behavior of TMMoveEx.
	 */
})();