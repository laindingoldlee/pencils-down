'use strict';
// Private saves live outside the web root. Each replay frame is an independently
// committed PUBLIC projection. Disk use grows with play, not with socket traffic.
const fs = require('node:fs');
const path = require('node:path');
const {randomBytes,createHash,timingSafeEqual} = require('node:crypto');
const VERSION = 1;
const MAX_SAVE = 8 * 1024 * 1024;
const token = () => randomBytes(32).toString('base64url');
const hash = s => createHash('sha256').update(s).digest('hex');
function matches(digest, provided) {
  return typeof provided === 'string' && /^[A-Za-z0-9_-]{43}$/.test(provided) &&
    typeof digest === 'string' && /^[a-f0-9]{64}$/.test(digest) &&
    timingSafeEqual(Buffer.from(hash(provided),'hex'),Buffer.from(digest,'hex'));
}
function atomic(file, value, backup) {
  const data = JSON.stringify(value);
  if (Buffer.byteLength(data) > MAX_SAVE) throw RangeError('Save exceeded limit');
  const temp = file + '.' + randomBytes(8).toString('hex') + '.tmp';
  try {
    const fd = fs.openSync(temp,'wx',0o600);
    try {
      fs.writeFileSync(fd,data);
      fs.fsyncSync(fd);
    } finally { fs.closeSync(fd); }
    if (backup && fs.existsSync(file)) {
      fs.copyFileSync(file,temp+'.bak');
      fs.renameSync(temp+'.bak',file+'.bak');
    }
    fs.renameSync(temp,file);
  } finally {
    fs.rmSync(temp,{force:true});
    fs.rmSync(temp+'.bak',{force:true});
  }
}
function read(file) {
  if (fs.statSync(file).size>MAX_SAVE) throw RangeError('Save exceeded limit');
  return JSON.parse(fs.readFileSync(file,'utf8'));
}
function storage(game, root) {
  if (!/^[a-z][a-z0-9-]{0,63}$/.test(game.id)) throw Error('Invalid game ID');
  const version = game.saveVersion ?? 1;
  const folder = code => {
    if (!/^[ABCDEFGHJKLMNPQRSTUVWXYZ23456789]{16}$/.test(code)) throw Error('Invalid room');
    return path.resolve(root,game.id,code);
  };
  if (root) fs.mkdirSync(path.resolve(root,game.id),{recursive:true,mode:0o700});
  return {
    persistent:Boolean(root),
    exists(code) { return Boolean(root) && fs.existsSync(folder(code)); },
    save(room) {
      if (!root) return;
      const dir = folder(room.code);
      fs.mkdirSync(dir,{recursive:true,mode:0o700});
      // Never serialize sockets, timers, bearer secrets, or actual voice packets.
      const data = {version, format:VERSION, game:game.id, code:room.code, n:room.seats.length, state:room.table};
      atomic(path.join(dir,'current.json'),data,!room.recovered);
      room.recovered = false;
    },
    load(code, check) {
      if (!root) return;
      const file = path.join(folder(code),'current.json');
      for (const backup of [false,true]) {
        try {
          const record = read(file+(backup ? '.bak':''));
          if (record.game !== game.id || record.code !== code || record.format !== VERSION) return;
          if (record.version !== version) {
            if (!Number.isInteger(record.version) || record.version>version || !game.migrate) return;
            record.state = game.migrate(record.state,record.version,version);
          }
          if (!check(record.n,record.state)) continue;
          return {...record,recovered:backup};
        } catch { /* Try the previous completed write on a damaged file. */ }
      }
    },
    frame(room, frame) {
      if (!root) {
        room.frames.push(structuredClone(frame));
        return;
      }
      const dir = folder(room.code);
      fs.mkdirSync(dir,{recursive:true,mode:0o700});
      atomic(path.join(dir,frame.index+'.json'),frame,false);
    },
    replay(room, index) {
      if (!Number.isSafeInteger(index) || index<0 || index>room.table.history) return;
      if (!root) return room.frames[index];
      const frame = read(path.join(folder(room.code),index+'.json'));
      return frame.index===index && frame.op==='replay' ? frame : undefined;
    }
  };
}
module.exports = {storage,token,hash,matches};
