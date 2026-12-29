const worldMap = new URL('./geography-world.png',import.meta.url).href;

export function geographyVisual(visual, escape, renderPin) {
  function diagram(className, label, contents) {
    return `<div class="question-visual geo-picture ${className}" role="img" aria-label="${escape(label)}">${contents}</div>`;
  }

  switch (visual.kind) {
    case 'geo-map': {
      const pins = visual.pins.map(pin => {
        const label = escape(pin.label);
        const description = escape(pin.label + ' is ' + pin.description);
        return `<span class="geo-pin-anchor" style="--pin-x:${Number(pin.x)}%;--pin-y:${Number(pin.y)}%">
          ${renderPin ? renderPin(pin) : `<span class="geo-pin" aria-label="${description}">${label}</span>`}
        </span>`;
      }).join('');
      return `<div class="question-visual geo-map" role="group" aria-label="Simplified world map">
        <img src="${worldMap}" width="1000" height="500" alt="Land areas outlined against pale blue water">
        ${pins}
      </div>`;
    }
    case 'geo-globe':
      return diagram('geo-globe','A small round model showing the continents and oceans, resting on a stand',
        `<span class="geo-globe-stand"><span class="geo-globe-ball" style="background-image:url('${worldMap}')"></span></span>`);
    case 'geo-landscape':
      return diagram('geo-landscape','A is beside a cloud in the sky. B is on a grassy bank. C is on the blue surface by the bank.',
        '<span class="geo-cloud"></span><span class="geo-grass"></span><span class="geo-pond"></span>' +
        '<b class="geo-letter sky">A</b><b class="geo-letter ground">B</b><b class="geo-letter pond">C</b>');
    case 'geo-floor':
      return diagram('geo-floor','A cross-section of the ocean. A is at the highest part of the ocean floor. B is at the lowest part. C is between them.',
        '<span class="geo-seabed"></span><b class="geo-letter high">A</b><b class="geo-letter low">B</b><b class="geo-letter middle">C</b>');
    case 'geo-person': {
      const towards = visual.facing === 'towards';
      return diagram('geo-person' + (towards ? ' facing-towards' : ''),
        'A child facing ' + (towards ? 'you' : 'away from you') + ', with arms outstretched. A is by the hand on the left of the picture and B is by the hand on the right.',
        '<b class="geo-letter">A</b><span class="geo-child"><i class="geo-head"></i><i class="geo-arms"></i><i class="geo-body"></i><i class="geo-legs"></i></span><b class="geo-letter">B</b>');
    }
    case 'geo-table':
      return diagram('geo-table','A tabletop seen from above. From left to right, there is a book, a pencil and a cup.',
        '<span>📘<small>Book</small></span><span>✏️<small>Pencil</small></span><span>☕<small>Cup</small></span>');
    case 'geo-position': {
      const position = escape(visual.position);
      return diagram('geo-position ' + position,visual.description,
        '<span class="geo-box"><i></i></span><span class="geo-ball"></span>');
    }
    case 'geo-room': {
      const shapes = {'Teacher’s desk':'desk','Pupil desk':'desk',Desk:'desk',Bed:'bed',Board:'board',
        Window:'window',Shelf:'storage',Cupboard:'storage',Door:'door',Rug:'rug',Chair:'chair'};
      const description = visual.items.map((item,index) =>
        'row ' + (Math.floor(index / 3) + 1) + ', column ' + (index % 3 + 1) + ': ' + (item || 'empty')).join('; ');
      return diagram('geo-room','Plan of a ' + visual.name + ' viewed from above. ' + description,
        visual.items.map(item => item ? `<span><i class="geo-furniture ${shapes[item] || ''}"></i><small>${escape(item)}</small></span>` : '<span></span>').join(''));
    }
    default:
      return '';
  }
}
