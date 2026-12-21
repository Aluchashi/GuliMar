import {LIMITS} from '../../shared/config.js';
export class TokenBucket {
  constructor(now=Date.now()) {this.tokens=LIMITS.burst;this.at=now;}
  take(now=Date.now()) {
    this.tokens=Math.min(LIMITS.burst,this.tokens+Math.max(0,now-this.at)*LIMITS.messagesPerSecond/1000);
    this.at=now;
    if(this.tokens<1) return false;
    this.tokens--;return true;
  }
}
