// Optional SuperCollider offline render. Run the block from its saved file.
// The desktop client automatically prefers these WAV files on its next import.
(
var root = PathName(thisProcess.nowExecutingPath).pathOnly +/+ "../bay/tabletop/sounds";
var def = SynthDef(\tableContact, { |out=0, freq=215, grain=0.12, decay=0.064|
    var tick = HPF.ar(WhiteNoise.ar(0.31), 2100) * EnvGen.ar(Env.perc(0.0006, 0.012));
    var friction = BPF.ar(PinkNoise.ar(grain), 1300, 0.46) * EnvGen.ar(Env.perc(0.004, 0.108));
    var body = Mix(Ringz.ar(Impulse.ar(0), freq * [1, 2.47, 4.18],
        decay * [1, 0.72, 0.32], [0.23, 0.079, 0.031]));
    var end = EnvGen.ar(Env.linen(0.0003, 0.18, 0.028), doneAction: 2);
    Out.ar(out, (tick + friction + body).tanh * end * 0.8);
});
var options = ServerOptions.new.numOutputBusChannels_(1).numInputBusChannels_(0);
[["pick", 594, 0.11, 0.035], ["land", 229, 0.22, 0.074], ["deny", 123, 0.16, 0.043]].do { |spec|
    var file = root +/+ (spec[0] ++ ".wav");
    var score = Score([
        [0.0, [\d_recv, def.asBytes]],
        [0.002, [\s_new, \tableContact, 1000, 0, 0, \freq, spec[1], \grain, spec[2], \decay, spec[3]]],
        [0.222, [\c_set, 0, 0]]
    ]);
    score.recordNRT(oscFilePath: file ++ ".osc", outputFilePath: file, sampleRate: 24000,
        headerFormat: "WAV", sampleFormat: "int16", options: options, duration: 0.225,
        action: { File.delete(file ++ ".osc"); file.postln; });
};
)
