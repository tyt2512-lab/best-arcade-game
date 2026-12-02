// VOID HARVEST — keyboard and mouse state. The game reads this, never the DOM
// events directly, so movement, aiming and firing stay testable and the same in
// normal play and in the deterministic screenshot scenes.
export class Input {
  constructor(canvas) {
    this.canvas = canvas;
    this.keys = new Set();
    this.pressed = new Set();
    this.mouseX = 0;
    this.mouseY = 0;
    this.mouseDown = false;
    this.mousePressed = false;
    this.rightDown = false;
    this.rightPressed = false;
    this.anyGesture = false;

    window.addEventListener('keydown', (event) => {
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(event.code)) {
        event.preventDefault();
      }
      if (!event.repeat) this.pressed.add(event.code);
      this.keys.add(event.code);
      this.anyGesture = true;
    });
    window.addEventListener('keyup', (event) => {
      this.keys.delete(event.code);
    });
    window.addEventListener('blur', () => {
      this.keys.clear();
      this.mouseDown = false;
      this.rightDown = false;
    });

    canvas.addEventListener('mousemove', (event) => {
      const point = this.toLogical(event.clientX, event.clientY);
      this.mouseX = point.x;
      this.mouseY = point.y;
    });
    canvas.addEventListener('mousedown', (event) => {
      const point = this.toLogical(event.clientX, event.clientY);
      this.mouseX = point.x;
      this.mouseY = point.y;
      this.anyGesture = true;
      if (event.button === 0) {
        this.mouseDown = true;
        this.mousePressed = true;
      } else if (event.button === 2) {
        this.rightDown = true;
        this.rightPressed = true;
      }
    });
    window.addEventListener('mouseup', (event) => {
      if (event.button === 0) this.mouseDown = false;
      if (event.button === 2) this.rightDown = false;
    });
    canvas.addEventListener('contextmenu', (event) => event.preventDefault());
  }

  // Convert a client pixel into logical playfield coordinates.
  toLogical(clientX, clientY) {
    const rect = this.canvas.getBoundingClientRect();
    return {
      x: ((clientX - rect.left) / rect.width) * this.canvas.width,
      y: ((clientY - rect.top) / rect.height) * this.canvas.height,
    };
  }

  down(code) {
    return this.keys.has(code);
  }

  wasPressed(code) {
    return this.pressed.has(code);
  }

  // Movement vector from WASD or the arrow keys, normalised.
  moveVector() {
    let x = 0;
    let y = 0;
    if (this.down('KeyA') || this.down('ArrowLeft')) x -= 1;
    if (this.down('KeyD') || this.down('ArrowRight')) x += 1;
    if (this.down('KeyW') || this.down('ArrowUp')) y -= 1;
    if (this.down('KeyS') || this.down('ArrowDown')) y += 1;
    if (x !== 0 && y !== 0) {
      const length = Math.hypot(x, y);
      x /= length;
      y /= length;
    }
    return { x, y };
  }

  get firing() {
    return this.mouseDown || this.down('Space');
  }

  get dashPressed() {
    return this.wasPressed('ShiftLeft') || this.wasPressed('ShiftRight') || this.rightPressed;
  }

  get confirmPressed() {
    return this.wasPressed('Enter') || this.mousePressed || this.wasPressed('Space');
  }

  get restartPressed() {
    return this.wasPressed('KeyR') || this.mousePressed || this.wasPressed('Enter');
  }

  // Call once per frame, after the game has read the edge-triggered presses.
  endFrame() {
    this.pressed.clear();
    this.mousePressed = false;
    this.rightPressed = false;
  }
}
