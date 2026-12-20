// Archive illustration.
window.AIDailyArt = (() => {
  const color = name => `var(--aidp-${name})`;
  const repeat = (n, draw) => Array.from({length:n},(_,i)=>draw(i)).join('');
  function globe() {
    const wire=color('blue'), sun=color('sun');
    return `<g fill="none" stroke="${wire}" stroke-width="1.1">
      <g transform="translate(736 219) rotate(25)">
        <circle r="181"/>
        ${repeat(13, i=>`<ellipse rx="${181*Math.sin(i*Math.PI/26)}" ry="181"/>`)}
        ${repeat(17, i=>{
          const angle=(i-8)*Math.PI/18;
          return `<ellipse cy="${Math.sin(angle)*171}" rx="${181*Math.cos(angle)}" ry="${Math.cos(angle)*59}"/>`
        })}
      </g>
      <g transform="translate(714 217) rotate(-22)">
        <ellipse rx="294" ry="65" stroke="${color('blue')}" stroke-width="2.1"/>
        <circle cx="-263" cy="29" r="12" fill="${color('blue')}" stroke="none"/>
        <circle cx="235" cy="-39" r="32" fill="${sun}" stroke="none"/>
      </g>
      ${repeat(25,i=>`<path stroke-width="2" d="M${455+234*Math.cos(i*.66)+i*7} ${207+172*Math.sin(i*.71)}h2"/>`)}
    </g>`;
  }
  const illustration = (content,box) => `<svg aria-hidden="true" viewBox="${box}" xmlns="http://www.w3.org/2000/svg">${content}</svg>`;
  const orbit = () => illustration(globe(),'384 0 696 430');
  return {orbit};
})();
