'use client';

import React, { useState, useEffect, useRef, useCallback } from 'react';

type Ring = 1 | 2 | 3 | 4 | 5;
type Strategy = 'broadcast' | 'stoic';

interface Node {
  id: string;
  ring: Ring;
  angle: number; // radians, for positioning
  label: string;
  peers: string[]; // node ids this node is connected to (only Stoic)
}

const RING_TRUST: Record<Ring, number> = {
  1: 0.90,
  2: 0.60,
  3: 0.30,
  4: 0.15,
  5: 0.05,
};

const RING_RADIUS = [0, 80, 140, 210, 280, 350]; // index = ring
const CENTER = { x: 300, y: 300 };
const NODE_RADIUS = 8;

const LABEL_POOL = [
  'WFM Leader', 'Ops Exec', 'Vendor CEO', 'Analyst', 'Community Member',
  'Intraday Expert', 'AI Researcher', 'CX Director', 'Startup Founder',
  'Consultant', 'Scheduler Pro', 'Forecasting Guru', 'Retention Specialist',
];

export default function App() {
  const [strategy, setStrategy] = useState<Strategy>('stoic');
  const [nodes, setNodes] = useState<Node[]>([]);
  const [actionCount, setActionCount] = useState(0);
  const [isRunning, setIsRunning] = useState(false);
  const [hoveredNode, setHoveredNode] = useState<Node | null>(null);
  const intervalRef = useRef<number | null>(null);

  const maxActions = strategy === 'broadcast' ? 500 : 50;
  const maxDistinct = strategy === 'broadcast' ? 300 : 45;

  const reset = () => {
    setNodes([]);
    setActionCount(0);
    setIsRunning(false);
    if (intervalRef.current) clearInterval(intervalRef.current);
  };

  const getDescription = (node: Node) => {
    if (strategy === 'broadcast') {
      {
      switch (node.ring) {
        case 1: return 'Somehow made it to inner circle (rare)';
        case 2: return 'Collaborator – extremely rare in broadcast';
        case 3: return 'Light connection – accepted request, no real contact';
        case 4: return 'Aware – got a templated email, ignored';
        case 5: return 'Barely aware – saw your logo once';
      }
    } else {
      switch (node.ring) {
        case 1: return 'Inner circle – trusted partner, co-creating';
        case 2: return 'Collaborator – had deep working sessions';
        case 3: return 'Light connection – thoughtful exchanges';
        case 4: return 'Aware – received a genuine micro-engagement';
        case 5: return 'Barely aware – just introduced';
      }
    }
    return '';
  };

  const performAction = useCallback(() => {
    setNodes(prev => {
      let newNodes = [...prev];
      const connectedCount = newNodes.length;

      // ---------- BROADCAST ----------
      if (strategy === 'broadcast') {
        const r = Math.random();

        // 75% new outreach
        if (r < 0.75 && connectedCount < maxDistinct) {
          const angle = Math.random() * Math.PI * 2;
          const newNode: Node = {
            id: `n${Date.now()}-${Math.random()}`,
            ring: 5,
            angle,
            label: LABEL_POOL[Math.floor(Math.random() * LABEL_POOL.length)],
            peers: [],
          };
          return [...newNodes, newNode];
        }

        // 15% weak strengthening
        if (r < 0.90 && newNodes.length > 0) {
          const idx = Math.floor(Math.random() * newNodes.length);
          const node = newNodes[idx];
          if (node.ring === 5) node.ring = 4 as Ring;
          else if (node.ring === 4 && Math.random() < 0.7) node.ring = 3 as Ring;
          else if (node.ring === 3 && Math.random() < 0.1) node.ring = 2 as Ring;
          else if (node.ring === 2 && Math.random() < 0.05) node.ring = 1 as Ring;
        }

        // 10% decay
        if (newNodes.length > 0) {
          const idx = Math.floor(Math.random() * newNodes.length);
          const node = newNodes[idx];
          if (node.ring < 5) {
            (node.ring as Ring) = (node.ring + 1) as Ring;
          } else {
            // disconnect
            newNodes = newNodes.filter((_, i) => i !== idx);
          }
        }

        return newNodes;
      }

      // ---------- STOIC ----------
      const r = Math.random();

      // 35% chance to add new contact
      if (r < 0.35 && connectedCount < maxDistinct) {
        const angle = Math.random() * Math.PI * 2;
        const newNode: Node = {
          id: `n${Date.now()}-${Math.random()}`,
          ring: 4,
          angle,
          label: LABEL_POOL[Math.floor(Math.random() * LABEL_POOL.length)],
          peers: [],
        };
        return [...newNodes, newNode];
      }

      // 55% deepening existing
      if (r < 0.90 && newNodes.length > 0) {
        // bias toward outer rings
        const candidates = newNodes.filter(n => n.ring > 1);
        const target = candidates.length > 0
          ? candidates[Math.floor(Math.random() * candidates.length)]
          : newNodes[Math.floor(Math.random() * newNodes.length)];

        if (target.ring > 1) {
          target.ring = (target.ring - 1) as Ring;
        }

        // Add peer connections when entering inner rings
        if (target.ring <= 3) {
          const possiblePeers = newNodes.filter(n => n.id !== target.id && n.ring <= 3);
          if (possiblePeers.length > 0 && Math.random() < 0.4) {
            const peer = possiblePeers[Math.floor(Math.random() * possiblePeers.length)];
            if (!target.peers.includes(peer.id)) target.peers.push(peer.id);
            if (!peer.peers.includes(target.id)) peer.peers.push(target.id);
          }
        }
        if (target.ring === 1 && target.peers.length < 3) {
          const inner = newNodes.filter(n => n.ring <= 2 && n.id !== target.id);
          while (target.peers.length < 3 && inner.length > 0) {
            const p = inner.find(n => !target.peers.includes(n.id));
            if (p) {
              target.peers.push(p.id);
              if (!p.peers.includes(target.id)) p.peers.push(target.id);
            }
          }
        }
      }

      // 10% mild decay
      if (newNodes.length > 0) {
        const outer = newNodes.filter(n => n.ring >= 3);
        const target = outer.length > 0
          ? outer[Math.floor(Math.random() * outer.length)]
          : newNodes[Math.floor(Math.random() * newNodes.length)];

        if (target.ring < 5) {
          target.ring = (target.ring + 1) as Ring;
        } else {
          // remove from graph
          return newNodes.filter(n => n.id !== target.id);
        }
      }

      return newNodes;
    });

    setActionCount(prev => prev + 1);
  }, [strategy, maxDistinct]);

  useEffect(() => {
    if (isRunning && actionCount < maxActions) {
      intervalRef.current = window.setTimeout(() => {
        performAction();
      }, 60); // ~16 actions/sec, smooth but not overwhelming
    } else if (actionCount >= maxActions) {
      setIsRunning(false);
    }
    return () => {
      if (intervalRef.current) clearTimeout(intervalRef.current);
    };
  }, [isRunning, actionCount, maxActions, performAction]);

  // Metrics calculation
  const connected = nodes.length;
  const strongTies = nodes.filter(n => n.ring <= 2).length;
  const totalTrust = nodes.reduce((sum, n) => sum + RING_TRUST[n.ring], 0);
  const avgTrust = connected > 0 ? totalTrust / connected : 0;
  const weightedDegree = totalTrust;
  const clusterRatio = connected > 0 ? nodes.filter(n => n.ring <= 3).length / connected : 0;
  const clusterLabel = clusterRatio < 0.3 ? 'Low' : clusterRatio < 0.7 ? 'Medium' : 'High';
  const efficiency = actionCount > 0 ? (strongTies / actionCount) * 100 : 0;

  return (
    <>
      <div className="min-h-screen bg-gradient-to-br from-slate-50 to-slate-100 text-slate-800">
        <div className="max-w-7xl mx-auto p-6 grid lg:grid-cols-2 gap-10">
          {/* LEFT COLUMN - Text */}
          <div className="space-y-8">
            <div>
              <h1 className="text-5xl font-bold text-indigo-700">Stoic Graph Marketing</h1>
              <p className="text-xl text-slate-600 mt-2">
                Next-Generation Marketing in the Age of AI-Generated Content
              </p>
            </div>

            <p className="text-lg leading-relaxed">
              <strong>Stoic Graph Marketing</strong> is Ted Lango’s approach to next-generation marketing in the age of AI-generated ‘slop’. 
              Instead of blasting thousands of people with automated messages, we use Stoic principles and graph theory to strengthen a small number of high-trust relationships — one micro-engagement at a time.
            </p>

            <section>
              <h2 className="text-2xl font-semibold mt-8 mb-3 text-indigo-700">The AI Slop Problem</h2>
              <p className="text-slate-700">
                AI has made it trivial to generate endless content and pseudo-personalized outreach. Inboxes are flooded, trust is collapsing, and traditional high-volume strategies now produce diminishing (often negative) returns.
              </p>
            </section>

            <section>
              <h2 className="text-2xl font-semibold mt-8 mb-3 text-indigo-700">Why Graph Theory?</h2>
              <p className="text-slate-700">
                People and organizations are <em>nodes</em>. Relationships are <em>edges</em> with weights (trust, recency, depth). 
                Broadcast outreach is blind search across the entire graph. Stoic Graph Marketing is a disciplined, heuristic search that concentrates effort on the most promising branches.
              </p>
            </section>

            <section>
              <h2 className="text-2xl font-semibold mt-8 mb-3 text-indigo-700">The Micro-Engagement Loop</h2>
              <ul className="list-disc pl-6 space-y-2 text-slate-700">
                <li><strong>Spark</strong> – start a specific, human interaction</li>
                <li><strong>Anchor</strong> – offer something genuinely useful</li>
                <li><strong>Deepen</strong> – revisit, understand context-stack, and compound trust</li>
              </ul>
            </section>

            <footer className="mt-16 text-center text-sm text-slate-500">
              Concept by <strong>Ted Lango</strong> ·{' '}
              <a href="https://wfmlabs.org" target="_blank" className="underline">WFM Labs</a> ·{' '}
              <a href="https://www.kyodosolutions.com/book" target="_blank" className="underline">Adaptive (book)</a>
            </footer>
          </div>

          {/* RIGHT COLUMN - Visualization & Controls */}
          <div className="space-y-6">
            <div className="bg-white rounded-xl shadow-lg p-6">
              <div className="flex justify-center gap-6 mb-6">
                <button
                  onClick={() => { reset(); setStrategy('broadcast'); }}
                  className={`px-6 py-3 rounded-lg font-medium transition ${
                    strategy === 'broadcast'
                      ? 'bg-indigo-600 text-white'
                      : 'bg-gray-200 text-gray-700 hover:bg-gray-300'
                  }`}
                >
                  Broadcast Outreach
                </button>
                <button
                  onClick={() => { reset(); setStrategy('stoic'); }}
                  className={`px-6 py-3 rounded-lg font-medium transition ${
                    strategy === 'stoic'
                      ? 'bg-indigo-600 text-white'
                      : 'bg-gray-200 text-gray-700 hover:bg-gray-300'
                  }`}
                >
                  Stoic Graph Marketing
                </button>
              </div>

              {/* SVG Graph */}
              <div className="flex justify-center">
                <svg width="600" height="600" viewBox="0 0 600 600" className="border border-slate-200 rounded-lg bg-white">
                  {/* Concentric rings */}
                  {[1,2,3,4,5].map(r => (
                    <circle
                      key={r}
                      cx={CENTER.x}
                      cy={CENTER.y}
                      r={RING_RADIUS[r]}
                      fill="none"
                      stroke="#e2e8f0"
                      strokeWidth="2"
                      opacity="0.6"
                    />
                  ))}

                  {/* Center node "You" */}
                  <circle cx={CENTER.x} cy={CENTER.y} r="20" fill="#4f46e5" />
                  <text x={CENTER.x} y={CENTER.y + 6} textAnchor="middle" fill="white" fontSize="14" fontWeight="bold">
                    You
                  </text>

                  {/* Edges from You */}
                  {nodes.map(node => {
                    const trust = RING_TRUST[node.ring];
                    const x2 = CENTER.x + Math.cos(node.angle) * RING_RADIUS[node.ring];
                    const y2 = CENTER.y + Math.sin(node.angle) * RING_RADIUS[node.ring];
                    return (
                      <line
                        key={`you-${node.id}`}
                        x1={CENTER.x}
                        y1={CENTER.y}
                        x2={x2}
                        y2={y2}
                        stroke="#6366f1"
                        strokeWidth={trust * 6}
                        opacity={0.4 + trust * 0.6}
                      />
                    );
                  })}

                  {/* Peer edges (Stoic only) */}
                  {strategy === 'stoic' &&
                    nodes.flatMap(node =>
                      node.peers.map(peerId => {
                        const peer = nodes.find(p => p.id === peerId);
                        if (!peer || peer.ring > 3 || node.ring > 3) return null;
                        const x1 = CENTER.x + Math.cos(node.angle) * RING_RADIUS[node.ring];
                        const y1 = CENTER.y + Math.sin(node.angle) * RING_RADIUS[node.ring];
                        const x2 = CENTER.x + Math.cos(peer.angle) * RING_RADIUS[peer.ring];
                        const y2 = CENTER.y + Math.sin(peer.angle) * RING_RADIUS[peer.ring];
                        return (
                          <line
                            key={`${node.id}-${peerId}`}
                            x1={x1} y1={y1} x2={x2} y2={y2}
                            stroke="#94a3b8"
                            strokeWidth="1.5"
                            opacity="0.6"
                          />
                        );
                      })
                    )}

                  {/* Nodes */}
                  {nodes.map(node => {
                    const x = CENTER.x + Math.cos(node.angle) * RING_RADIUS[node.ring];
                    const y = CENTER.y + Math.sin(node.angle) * RING_RADIUS[node.ring];
                    return (
                      <g
                        key={node.id}
                        onMouseEnter={() => setHoveredNode(node)}
                        onMouseLeave={() => setHoveredNode(null)}
                        style={{ cursor: 'pointer' }}
                      >
                        <circle
                          cx={x}
                          cy={y}
                          r={NODE_RADIUS}
                          fill={node.ring <= 2 ? '#4f46e5' : '#64748b'}
                          stroke="#fff"
                          strokeWidth="2"
                        />
                        {hoveredNode?.id === node.id && (
                          <text
                            x={x}
                            y={y - 20}
                            textAnchor="middle"
                            fontSize="12"
                            fill="#1e293b"
                          >
                            {node.label}
                          </text>
                        )}
                      </g>
                    );
                  })}
                </svg>
              </div>

              {/* Tooltip */}
              {hoveredNode && (
                <div className="absolute bg-white shadow-xl rounded-lg p-4 max-w-xs border border-slate-200 pointer-events-none"
                     style={{
                       left: `${event?.clientX || 0}px`,
                       top: `${(event?.clientY || 0) + 20}px`,
                       transform: 'translate(-50%, 0)',
                     }}>
                  <div className="font-semibold">{hoveredNode.label}</div>
                  <div className="text-sm text-slate-600 mt-1">{getDescription(hoveredNode)}</div>
                </div>
              )}

              {/* Controls */}
              <div className="mt-6 flex flex-wrap justify-center gap-4">
                <button
                  onClick={() => setIsRunning(!isRunning)}
                  disabled={actionCount >= maxActions}
                  className="px-6 py-3 bg-indigo-600 text-white rounded-lg font-medium hover:bg-indigo-700 disabled:bg-gray-400"
                >
                  {isRunning ? 'Pause' : actionCount >= maxActions ? 'Complete' : 'Run Simulation'}
                </button>
                <button
                  onClick={reset}
                  className="px-6 py-3 bg-gray-600 text-white rounded-lg font-medium hover:bg-gray-700"
                >
                  Reset
                </button>
                <button
                  onClick={performAction}
                  disabled={isRunning || actionCount >= maxActions}
                  className="px-4 py-2 bg-slate-500 text-white rounded hover:bg-slate-600 disabled:bg-gray-400"
                >
                  Step Once
                </button>
              </div>

              <div className="text-center mt-4 text-lg font-medium">
                Actions: {actionCount} / {maxActions} ({strategy === 'broadcast' ? 'Broadcast Outreach' : 'Stoic Graph Marketing'})
              </div>

              {/* Metrics Panel */}
              <div className="mt-8 bg-slate-50 rounded-lg p-5 text-sm">
                <h3 className="font-bold text-lg mb-3">Math Behind This</h3>
                <div className="grid grid-cols-2 gap-3">
                  <div>People reached: <strong>{connected}</strong></div>
                  <div>Strong relationships (≥0.60): <strong>{strongTies}</strong></div>
                  <div>Average trust: <strong>{avgTrust.toFixed(2)}</strong></div>
                  <div>Weighted degree: <strong>{weightedDegree.toFixed(1)}</strong></div>
                  <div>Cluster focus: <strong>{clusterLabel}</strong></div>
                  <div>Strong ties per 100 actions: <strong>{efficiency.toFixed(1)}</strong></div>
                </div>
                <div className="mt-4 text-xs text-slate-600">
                  T̄ = (1/N) Σ tᵢ  W = Σ tᵢ
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </>
  );
}