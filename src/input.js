import { clamp } from './math.js';
import { getHitNodeId } from './renderer.js';

export class InputController {
  constructor(canvas, getState, callbacks = {}) {
    this.canvas = canvas;
    this.getState = getState;
    this.callbacks = callbacks;

    this.left = false;
    this.right = false;
    this.fineLeft = false;
    this.fineRight = false;
    this.brake = false;

    this.dragNodeId = null;
    this.dragStartAngle = 0;
    this.dragStartX = 0;
    this.dragStartY = 0;
    this.dragTargetAngle = null;
    this.pointerWorldX = null;
    this.pointerWorldY = null;

    this._onKeyDown = this._onKeyDown.bind(this);
    this._onKeyUp = this._onKeyUp.bind(this);
    this._onPointerDown = this._onPointerDown.bind(this);
    this._onPointerMove = this._onPointerMove.bind(this);
    this._onPointerUp = this._onPointerUp.bind(this);

    window.addEventListener('keydown', this._onKeyDown);
    window.addEventListener('keyup', this._onKeyUp);
    canvas.addEventListener('pointerdown', this._onPointerDown);
    window.addEventListener('pointermove', this._onPointerMove);
    window.addEventListener('pointerup', this._onPointerUp);
    window.addEventListener('pointercancel', this._onPointerUp);
  }

  destroy() {
    window.removeEventListener('keydown', this._onKeyDown);
    window.removeEventListener('keyup', this._onKeyUp);
    this.canvas.removeEventListener('pointerdown', this._onPointerDown);
    window.removeEventListener('pointermove', this._onPointerMove);
    window.removeEventListener('pointerup', this._onPointerUp);
    window.removeEventListener('pointercancel', this._onPointerUp);
  }

  clearDrag() {
    this.dragNodeId = null;
    this.dragTargetAngle = null;
  }

  _toWorld(event) {
    const rect = this.canvas.getBoundingClientRect();
    const scaleX = this.canvas.width / Math.max(1, rect.width);
    const scaleY = this.canvas.height / Math.max(1, rect.height);
    return {
      x: (event.clientX - rect.left) * scaleX,
      y: (event.clientY - rect.top) * scaleY,
    };
  }

  _onKeyDown(event) {
    const code = event.code;
    const state = this.getState();

    // Prevent arrow/space scroll jumps inside game viewport
    if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Space', 'Tab'].includes(code)) {
      event.preventDefault();
    }

    this.callbacks.onUserGesture?.();

    if (code === 'KeyM') {
      this.callbacks.onToggleMute?.();
      return;
    }

    if (code === 'KeyR') {
      if (state.mode === 'playing' || state.mode === 'paused' || state.mode === 'lost' || state.mode === 'won') {
        this.callbacks.onRestart?.();
      }
      return;
    }

    if (code === 'KeyP' || code === 'Escape') {
      if (state.mode === 'playing' || state.mode === 'paused') {
        this.callbacks.onTogglePause?.();
      }
      return;
    }

    if (code === 'Enter' || code === 'Space') {
      if (state.mode === 'title') {
        this.callbacks.onStart?.();
        return;
      }
      if (state.mode === 'won') {
        this.callbacks.onNextOrRetry?.();
        return;
      }
      if (state.mode === 'lost') {
        this.callbacks.onRestart?.();
        return;
      }
    }

    if (state.mode !== 'playing') return;

    if (code === 'ArrowLeft' || code === 'KeyA') this.left = true;
    if (code === 'ArrowRight' || code === 'KeyD') this.right = true;
    if (code === 'KeyQ') this.fineLeft = true;
    if (code === 'KeyE') this.fineRight = true;
    if (code === 'Space') this.brake = true;

    if (code === 'ArrowUp' || code === 'KeyW') {
      this.callbacks.onCycleNode?.(-1);
    } else if (code === 'ArrowDown' || code === 'KeyS' || code === 'Tab') {
      this.callbacks.onCycleNode?.(1);
    } else if (code === 'Digit1') {
      this.callbacks.onSelectNode?.(0);
    } else if (code === 'Digit2') {
      this.callbacks.onSelectNode?.(1);
    } else if (code === 'Digit3') {
      this.callbacks.onSelectNode?.(2);
    } else if (code === 'Digit4') {
      this.callbacks.onSelectNode?.(3);
    }
  }

  _onKeyUp(event) {
    const code = event.code;
    if (code === 'ArrowLeft' || code === 'KeyA') this.left = false;
    if (code === 'ArrowRight' || code === 'KeyD') this.right = false;
    if (code === 'KeyQ') this.fineLeft = false;
    if (code === 'KeyE') this.fineRight = false;
    if (code === 'Space') this.brake = false;
  }

  _onPointerDown(event) {
    const state = this.getState();
    this.callbacks.onUserGesture?.();
    if (state.mode !== 'playing') return;

    const pt = this._toWorld(event);
    this.pointerWorldX = pt.x;
    this.pointerWorldY = pt.y;

    const hitId = getHitNodeId(state, pt.x, pt.y);
    const targetId = hitId !== null ? hitId : state.activeNodeIndex;
    const node = state.nodes[targetId];
    if (!node) return;

    if (hitId !== null) {
      this.callbacks.onSelectNode?.(hitId);
    }
    this.dragNodeId = node.id;
    this.dragStartAngle = node.targetAngle;
    this.dragStartX = pt.x;
    this.dragStartY = pt.y;
    this.dragTargetAngle = node.targetAngle;
  }

  _onPointerMove(event) {
    const pt = this._toWorld(event);
    this.pointerWorldX = pt.x;
    this.pointerWorldY = pt.y;

    if (this.dragNodeId === null) return;
    const state = this.getState();
    if (state.mode !== 'playing') {
      this.clearDrag();
      return;
    }

    const node = state.nodes[this.dragNodeId];
    if (!node) return;

    // Intuitive grading drag: pull right/down tilts clockwise, left/up counter-clockwise
    const dx = pt.x - this.dragStartX;
    const dy = pt.y - this.dragStartY;
    const sideSign = pt.x >= node.x ? 1 : -1;
    const deltaAngle = (dy * 0.0052 * sideSign) + dx * 0.0022;
    this.dragTargetAngle = clamp(this.dragStartAngle + deltaAngle, node.minAngle, node.maxAngle);
  }

  _onPointerUp() {
    this.clearDrag();
  }
}
