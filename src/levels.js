export const LEVELS = [
  {
    id: 'chamber-1',
    name: 'CHAMBER I · TWO-NODE KILN',
    shortName: 'CHAMBER I',
    subtitle: 'Balance brass plumb-bobs across two coupled inclinometers. No active thermal cracks.',
    spawn: {
      nodeId: 0,
      localX: -158,
    },
    nodes: [
      {
        label: 'NODE I',
        x: 460,
        y: 238,
        halfLen: 225,
        thickness: 26,
        startAngle: 0.04,
        minAngle: -0.34,
        maxAngle: 0.36,
        exitDir: 'right',
        targetNodeId: 1,
        targetLandingX: 162,
        coupledTo: 1,
        coupledFactor: 0.09,
        transferGate: {
          localX: 214,
          minAngle: 0.03,
          maxAngle: 0.38,
          chuteId: 0,
        },
      },
      {
        label: 'NODE II',
        x: 595,
        y: 442,
        halfLen: 235,
        thickness: 26,
        startAngle: -0.05,
        minAngle: -0.36,
        maxAngle: 0.34,
        exitDir: 'left',
        hasGoal: true,
        coupledTo: 0,
        coupledFactor: 0.09,
        transferGate: {
          localX: -222,
          minAngle: -0.38,
          maxAngle: -0.02,
          isGoal: true,
        },
      },
    ],
    chutes: [
      {
        id: 0,
        fromNode: 0,
        toNode: 1,
        landingLocalX: 162,
        exitSpeed: -115, // Reverses direction left along Node II
        p0: { x: 686, y: 268 },
        p1: { x: 808, y: 318 },
        p2: { x: 758, y: 404 },
        duration: 0.62,
      },
    ],
    goal: {
      x: 262,
      y: 486,
      radius: 56,
      facing: 'right',
      label: 'FIRING CRADLE',
    },
    walls: [
      // Gentle decorative left loading stop near spawn
      { x1: 185, y1: 168, x2: 215, y2: 256, label: 'load-wall' },
    ],
    spotlight: {
      enabled: false,
    },
    thermal: {
      enabled: false,
      cracks: [],
    },
  },
];
