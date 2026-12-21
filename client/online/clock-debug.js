export function createClockDebug(getClient) {
  const panel=document.createElement('details');
  panel.className='on-clock-debug';
  const title=document.createElement('summary');title.textContent='Network clock';
  const data=document.createElement('pre');panel.append(title,data);
  function update() {
    const client=getClient(),s=client?.clock.stats();
    if(!s) {data.textContent='Disconnected';return;}
    const ms=n=>n.toFixed(1)+' ms';
    data.textContent=['RTT '+ms(client.rtt),'avg '+ms(s.rttAvg)+' · min '+ms(s.rttMin)+' · max '+ms(s.rttMax),
      'jitter '+ms(s.jitter),'offset '+ms(s.offset)].join('\n');
  }
  update();return {panel,update};
}
