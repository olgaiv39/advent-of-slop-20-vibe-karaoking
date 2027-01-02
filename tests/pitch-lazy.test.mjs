import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {PitchReader,noteName} from '../src/pitch.ts';
import {fingerprint,groups} from './pitch-lazy-fixtures.mjs';

const expected=JSON.parse(readFileSync(new URL('./pitch-lazy-expected.json',import.meta.url)));

test('lazy scan matches eager production exactly through reused buffers and changing rates',()=>{
  const pitch=new PitchReader();
  for(const {name,rows} of groups()){
    assert.equal(fingerprint(pitch,rows,value=>{
      if(!value)return;
      assert.equal(value.midi,69+12*Math.log2(value.hz/440));
      assert.equal(value.name,noteName(value.midi));
    }),expected[name],`matched production fields at diagnostic group ${name}`);
  }
});
