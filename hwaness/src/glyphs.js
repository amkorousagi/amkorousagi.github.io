// 블록에 새길 글자 목록. 문구를 바꾸면 자동으로 따라간다.
import { FOES, IDLE_SAYS } from './data.js';
export const GRID = 16;
export const glyphs = [...new Set([...Object.values(FOES).flatMap((f) => f.says || []), ...IDLE_SAYS, '제가 고칠게요!', '야!'].join('').replace(/\s/g, ''))];
