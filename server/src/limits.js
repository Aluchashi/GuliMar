import {LIMITS} from '../../shared/config.js';
export class TokenBucket {
  constructor(now=Date.now(),rate=LIMITS.messagesPerSecond,burst=LIMITS.burst) {
    this.rate=rate;this.burst=burst;this.tokens=burst;this.at=now;
  }
  take(now=Date.now()) {
    this.tokens=Math.min(this.burst,this.tokens+Math.max(0,now-this.at)*this.rate/1000);
    this.at=now;
    if(this.tokens<1) return false;
    this.tokens--;return true;
  }
}
