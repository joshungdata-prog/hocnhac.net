export * from "./types";
export { parseMusicXml, parseMusicXmlDocument, ScoreParseError } from "./parse";
export { unrollMeasures } from "./unroll";
export {
  buildTimeline, beatTicks, tickToSeconds, secondsToTick, stepIndexAt, writtenTempoAt, DEFAULT_BPM,
  type TimelineOptions, type Beat,
} from "./timeline";
export { extractMxl, isZip } from "./mxl";
export { scoreMetadata, type ScoreMeta, type ScorePartMeta } from "./meta";
export { PianoSampler, click, type Instrument } from "./audio/sampler";
export { CountVoice, countInPlan, woodClick, COUNT_WORDS, type CountHit, type SoundHandle } from "./audio/count-voice";
export { Transport, type CountInOptions, type TransportOptions, type MediaTrack, type TransportState } from "./audio/transport";
export { buildScoreLayout, playheadAt, hitTest, type ScoreLayout, type DrawnNote, type DrawnMeasure, type PlayheadState, type PlayheadOptions, type Ball } from "./render/score-map";
export { filterHandXml, transposeXml, displayXml, LYRIC_COLOR, NOTE_NAME_COLOR, type HandMode } from "./xml-transform";
export { detectPitch, freqToNote, midiToFreq, midiName, tapTempo, metronomeTick, tempoMarking, type NoteInfo, type MetronomeConfig, type MetronomeTick } from "./tools/tools";
export { buildStaffModel, staffPosition, midiToStep, flagCount, typeFromTicks, keySignaturePositions, type StaffModel, type StaffTrack, type StaffEvent } from "./staff";
export { SOLFEGE_NAMES, solfegeName, solfegeNameOctave, solfegeLanes, demoLane, solfegePitch, matchSungPitch, MicStabilizer, SolfegeGame, INTRO_MS, type SolfegeNote, type SolfegeLane, type ReadingMode, type WrongPolicy, type GamePhase, type GameSound } from "./solfege";
export { DRUM_GM, GM_DRUM, DRUM_LABELS, DRUM_KEYS, PAD_OF, classifyDrum, drumOf, drumHits, drumTimeline, judgeDrumHit, demoDrumXml, type DrumKey, type DrumHit } from "./drums";
export {
  BRASS_PRESETS, BRASS_PROFILES, WOODWIND_KEYS, brassPreset, guessProfile, brassParts, brassFingering, slideFraction, brassSteps, brassPitch, centsOff, BrassGate, demoBrassXml,
  type BrassPreset, type BrassProfile, type BrassPartConfig, type BrassPartInfo, type BrassStep, type FingeringKind, type GateResult,
} from "./brass";
export { VOICE_RANGES, voiceGender, readNoteOf, voiceDescriptor, octavePlan, voiceArticulation, type ReadNote, type VoiceDescriptor, type VoiceGender, type VoiceSpeed, type VoiceWord } from "./read-music";
export {
  parseBandScore, blankBandScore, buildBars, generateBand, parseProgression, parseChordSymbol, chordLabel, defaultProgression, flatPreferred, partKind, sectionPresets,
  drumPattern, bassPattern, detectOnset, encodeWav, SECTIONS, KIND_IV, SHARP_NAMES, FLAT_NAMES,
  type BandScore, type BandPart, type BandMeasure, type BandNote, type Bar, type Section, type SectionType, type BandConfig, type BandEvents, type BandStyle, type CompMode, type Chord, type PartKind,
} from "./band";
export * from "./sax";
