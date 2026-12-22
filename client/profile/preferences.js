/* Local player preferences. Storage is supplied lazily for restricted browsers. */
(function (root) {
  'use strict';
  function create({defaultCharacter, characters, defaultMinutes, minutes, difficulties,
    cleanName, randomName, reducedMotion, storage}) {
    const settings = {reducedMotion: !!reducedMotion, name: '', character: defaultCharacter,
      muted: false, sens: 1, matchMinutes: defaultMinutes, difficulty: 'normal',
      highContrast: false, colorAssist: false, uiScale: 1, effectsVolume: 1, musicVolume: 0, showPerformance: true};
    try {
      const profile = JSON.parse(storage().getItem('gulimar_profile') || '{}');
      settings.muted = profile.muted;
      settings.sens = profile.sens;
      settings.matchMinutes = profile.matchMinutes;
      settings.difficulty = profile.difficulty;
      if (typeof profile.reducedMotion === 'boolean') settings.reducedMotion = profile.reducedMotion;
      settings.highContrast = profile.highContrast === true;
      settings.colorAssist = profile.colorAssist === true;
      if (typeof profile.showPerformance === 'boolean') settings.showPerformance = profile.showPerformance;
      for (const [key, min, max] of [['uiScale', .85, 1.25], ['effectsVolume', 0, 1], ['musicVolume', 0, 1]]) {
        if (typeof profile[key] === 'number' && Number.isFinite(profile[key]))
          settings[key] = Math.max(min, Math.min(max, profile[key]));
      }
    } catch (_) { /* Use defaults if storage is unavailable. */ }
    if (!difficulties[settings.difficulty]) settings.difficulty = 'normal';
    settings.sens = Math.max(0.5, Math.min(2, Number(settings.sens) || 1));
    settings.matchMinutes = minutes.includes(Number(settings.matchMinutes)) ? Number(settings.matchMinutes) : defaultMinutes;
    settings.muted = !!settings.muted;
    try {
      settings.name = cleanName(storage().getItem('guli.name') || '') || randomName();
      const id = storage().getItem('guli.character');
      settings.character = characters.some(c => c.id === id) ? id : defaultCharacter;
    } catch (_) {
      settings.name = randomName();
      settings.character = defaultCharacter;
    }
    function save() {
      try {
        const store = storage();
        store.setItem('guli.name', settings.name);
        store.setItem('guli.character', settings.character);
        store.setItem('gulimar_profile', JSON.stringify({muted: settings.muted, sens: settings.sens,
          reducedMotion: settings.reducedMotion, matchMinutes: settings.matchMinutes, difficulty: settings.difficulty,
          highContrast: settings.highContrast, colorAssist: settings.colorAssist, uiScale: settings.uiScale,
          effectsVolume: settings.effectsVolume, musicVolume: settings.musicVolume, showPerformance: settings.showPerformance}));
      } catch (_) { /* Preferences still work for this session. */ }
    }
    return {settings, save};
  }
  root.GuliPreferences = {create};
  if (typeof module !== 'undefined' && module.exports) module.exports = root.GuliPreferences;
})(globalThis);
