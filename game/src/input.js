// Keyboard and mouse, in one place. Keys are tracked by code so layouts
// do not matter; a mouse click on the map sets an autopilot target, and a
// click on the scan button starts a scan.
export function createInput() {
  return {
    up: false,
    down: false,
    left: false,
    right: false,
    scanKey: false,
    autopilot: false,
    navTarget: null,
    click: null, // {x, y} in view coordinates, consumed by the loop
    anyKey: false,
  };
}

export function bindInput(input, canvas, onFirstGesture) {
  const down = (e) => {
    if (e.repeat) return;
    input.anyKey = true;
    onFirstGesture();
    switch (e.code) {
      case 'ArrowUp':
      case 'KeyW':
        input.up = true;
        break;
      case 'ArrowDown':
      case 'KeyS':
        input.down = true;
        break;
      case 'ArrowLeft':
      case 'KeyA':
        input.left = true;
        break;
      case 'ArrowRight':
      case 'KeyD':
        input.right = true;
        break;
      case 'KeyE':
        input.scanKey = true;
        break;
      case 'Enter':
      case 'Space':
        input.scanKey = true;
        break;
      default:
        break;
    }
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) {
      e.preventDefault();
    }
  };
  const up = (e) => {
    switch (e.code) {
      case 'ArrowUp':
      case 'KeyW':
        input.up = false;
        break;
      case 'ArrowDown':
      case 'KeyS':
        input.down = false;
        break;
      case 'ArrowLeft':
      case 'KeyA':
        input.left = false;
        break;
      case 'ArrowRight':
      case 'KeyD':
        input.right = false;
        break;
      case 'KeyE':
      case 'Enter':
      case 'Space':
        input.scanKey = false;
        break;
      default:
        break;
    }
  };
  window.addEventListener('keydown', down);
  window.addEventListener('keyup', up);
  canvas.addEventListener('pointerdown', (e) => {
    onFirstGesture();
    const rect = canvas.getBoundingClientRect();
    input.click = {
      x: (e.clientX - rect.left) * (canvas.width / rect.width),
      y: (e.clientY - rect.top) * (canvas.height / rect.height),
    };
  });
  window.addEventListener('blur', () => {
    input.up = input.down = input.left = input.right = input.scanKey = false;
  });
}
