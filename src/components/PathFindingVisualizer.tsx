"use client";

import React, { useState, useCallback, useEffect } from "react";

interface Cell {
  row: number;
  col: number;
  isWall: boolean;
  isStart: boolean;
  isEnd: boolean;
  distance: number;
  isVisited: boolean;
  previousNode: Cell | null;
  isPath: boolean;
}

interface VisualizerState {
  grid: Cell[][];
  isRunning: boolean;
  isComplete: boolean;
  startNode: { row: number; col: number } | null;
  endNode: { row: number; col: number } | null;
  mode: "wall" | "start" | "end";
  stats: {
    nodesVisited: number;
    pathLength: number;
    executionTime: number;
  };
}

// Min-Heap (Priority Queue)
class MinHeap {
  private heap: { node: Cell; distance: number }[] = [];

  push(node: Cell, distance: number) {
    this.heap.push({ node, distance });
    this.bubbleUp(this.heap.length - 1);
  }

  pop(): { node: Cell; distance: number } | null {
    if (this.heap.length === 0) return null;
    const min = this.heap[0];
    const last = this.heap.pop()!;
    if (this.heap.length > 0) {
      this.heap[0] = last;
      this.sinkDown(0);
    }
    return min;
  }

  isEmpty(): boolean {
    return this.heap.length === 0;
  }

  private bubbleUp(index: number) {
    while (index > 0) {
      const parentIndex = Math.floor((index - 1) / 2);
      if (this.heap[parentIndex].distance <= this.heap[index].distance) break;
      [this.heap[parentIndex], this.heap[index]] = [
        this.heap[index],
        this.heap[parentIndex],
      ];
      index = parentIndex;
    }
  }

  private sinkDown(index: number) {
    const length = this.heap.length;
    while (true) {
      let leftChild = 2 * index + 1;
      let rightChild = 2 * index + 2;
      let swap = null;
      const element = this.heap[index];

      if (
        leftChild < length &&
        this.heap[leftChild].distance < element.distance
      ) {
        swap = leftChild;
      }

      if (rightChild < length) {
        if (
          (swap === null &&
            this.heap[rightChild].distance < element.distance) ||
          (swap !== null &&
            this.heap[rightChild].distance < this.heap[leftChild].distance)
        ) {
          swap = rightChild;
        }
      }

      if (swap === null) break;
      [this.heap[index], this.heap[swap]] = [this.heap[swap], this.heap[index]];
      index = swap;
    }
  }
}

const ROWS = 20;
const COLS = 40;
const ANIMATION_SPEED = 15;

export default function DijkstraVisualizer() {
  const [state, setState] = useState<VisualizerState>({
    grid: [],
    isRunning: false,
    isComplete: false,
    startNode: null,
    endNode: null,
    mode: "wall",
    stats: {
      nodesVisited: 0,
      pathLength: 0,
      executionTime: 0,
    },
  });

  const [mouseIsPressed, setMouseIsPressed] = useState(false);
  const [isDrawingWalls, setIsDrawingWalls] = useState(false);

  // Initialize grid
  const initializeGrid = useCallback(() => {
    const grid: Cell[][] = [];
    for (let row = 0; row < ROWS; row++) {
      const currentRow: Cell[] = [];
      for (let col = 0; col < COLS; col++) {
        currentRow.push({
          row,
          col,
          isWall: false,
          isStart: false,
          isEnd: false,
          distance: Infinity,
          isVisited: false,
          previousNode: null,
          isPath: false,
        });
      }
      grid.push(currentRow);
    }
    return grid;
  }, []);

  useEffect(() => {
    setState((prev) => ({
      ...prev,
      grid: initializeGrid(),
    }));
  }, [initializeGrid]);

  // Handle mouse down
  const handleMouseDown = useCallback(
    (row: number, col: number) => {
      if (state.isRunning) return;
      setMouseIsPressed(true);

      setState((prev) => {
        const newGrid = prev.grid.map((gridRow) => [...gridRow]);
        const targetCell = newGrid[row][col];

        if (prev.mode === "start") {
          if (prev.startNode) {
            newGrid[prev.startNode.row][prev.startNode.col].isStart = false;
          }
          targetCell.isStart = true;
          targetCell.isWall = false;
          return {
            ...prev,
            grid: newGrid,
            startNode: { row, col },
            isComplete: false,
          };
        } else if (prev.mode === "end") {
          if (prev.endNode) {
            newGrid[prev.endNode.row][prev.endNode.col].isEnd = false;
          }
          targetCell.isEnd = true;
          targetCell.isWall = false;
          return {
            ...prev,
            grid: newGrid,
            endNode: { row, col },
            isComplete: false,
          };
        } else if (prev.mode === "wall") {
          if (!targetCell.isStart && !targetCell.isEnd) {
            targetCell.isWall = !targetCell.isWall;
          }
          return {
            ...prev,
            grid: newGrid,
            isComplete: false,
          };
        }
        return prev;
      });
    },
    [state.isRunning, state.mode],
  );

  // Handle mouse enter
  const handleMouseEnter = useCallback(
    (row: number, col: number) => {
      if (!mouseIsPressed || state.isRunning || state.mode !== "wall") return;

      setState((prev) => {
        const newGrid = prev.grid.map((gridRow) => [...gridRow]);
        const cell = newGrid[row][col];
        if (!cell.isStart && !cell.isEnd) {
          cell.isWall = isDrawingWalls;
        }
        return { ...prev, grid: newGrid, isComplete: false };
      });
    },
    [mouseIsPressed, isDrawingWalls, state.isRunning, state.mode],
  );

  const handleMouseUp = useCallback(() => {
    setMouseIsPressed(false);
    setIsDrawingWalls(false);
  }, []);

  // Get neighbors
  const getNeighbors = useCallback((node: Cell, grid: Cell[][]) => {
    const neighbors: Cell[] = [];
    const { row, col } = node;
    if (row > 0) neighbors.push(grid[row - 1][col]);
    if (row < ROWS - 1) neighbors.push(grid[row + 1][col]);
    if (col > 0) neighbors.push(grid[row][col - 1]);
    if (col < COLS - 1) neighbors.push(grid[row][col + 1]);
    return neighbors.filter((neighbor) => !neighbor.isWall);
  }, []);

  // Get shortest path by backtracking
  const getShortestPath = useCallback((endNode: Cell) => {
    const path: Cell[] = [];
    let currentNode: Cell | null = endNode;
    while (currentNode !== null) {
      path.unshift(currentNode);
      currentNode = currentNode.previousNode;
    }
    return path;
  }, []);

  // Dijkstra's algorithm
  const dijkstra = useCallback(
    (grid: Cell[][], startNode: Cell, endNode: Cell) => {
      const visitedNodesInOrder: Cell[] = [];

      // Reset all nodes
      for (let row = 0; row < ROWS; row++) {
        for (let col = 0; col < COLS; col++) {
          grid[row][col].distance = Infinity;
          grid[row][col].isVisited = false;
          grid[row][col].previousNode = null;
        }
      }

      startNode.distance = 0;
      const heap = new MinHeap();
      heap.push(startNode, 0);

      while (!heap.isEmpty()) {
        const current = heap.pop()!;
        const currentNode = current.node;

        if (currentNode.isVisited) continue;
        if (currentNode.isWall) continue;

        currentNode.isVisited = true;
        visitedNodesInOrder.push(currentNode);

        if (currentNode === endNode) break;

        const neighbors = getNeighbors(currentNode, grid);
        for (const neighbor of neighbors) {
          if (neighbor.isVisited) continue;
          const newDistance = currentNode.distance + 1;
          if (newDistance < neighbor.distance) {
            neighbor.distance = newDistance;
            neighbor.previousNode = currentNode;
            heap.push(neighbor, newDistance);
          }
        }
      }

      return visitedNodesInOrder;
    },
    [getNeighbors],
  );

  // Visualize algorithm with animation
  const visualizeAlgorithm = useCallback(async () => {
    if (!state.startNode || !state.endNode) {
      alert("Please set both start and end points!");
      return;
    }

    const startTime = performance.now();
    setState((prev) => ({
      ...prev,
      isRunning: true,
      isComplete: false,
      stats: { nodesVisited: 0, pathLength: 0, executionTime: 0 },
    }));

    // Reset grid
    const grid = state.grid.map((row) =>
      row.map((cell) => ({
        ...cell,
        distance: Infinity,
        isVisited: false,
        previousNode: null,
        isPath: false,
      })),
    );

    const startNode = grid[state.startNode.row][state.startNode.col];
    const endNode = grid[state.endNode.row][state.endNode.col];

    const visitedNodesInOrder = dijkstra(grid, startNode, endNode);

    // Animate visited nodes
    for (let i = 0; i < visitedNodesInOrder.length; i++) {
      await new Promise((resolve) => setTimeout(resolve, ANIMATION_SPEED));
      setState((prev) => {
        const newGrid = prev.grid.map((row) => [...row]);
        const node = visitedNodesInOrder[i];
        newGrid[node.row][node.col].isVisited = true;
        return { ...prev, grid: newGrid };
      });
    }

    // Pause before showing path
    await new Promise((resolve) => setTimeout(resolve, 200));

    // Animate shortest path
    const shortestPath = getShortestPath(endNode);
    for (let i = 0; i < shortestPath.length; i++) {
      await new Promise((resolve) => setTimeout(resolve, ANIMATION_SPEED * 2));
      setState((prev) => {
        const newGrid = prev.grid.map((row) => [...row]);
        const node = shortestPath[i];
        newGrid[node.row][node.col].isPath = true;
        return { ...prev, grid: newGrid };
      });
    }

    const endTime = performance.now();
    setState((prev) => ({
      ...prev,
      isRunning: false,
      isComplete: true,
      stats: {
        nodesVisited: visitedNodesInOrder.length,
        pathLength: shortestPath.length > 0 ? shortestPath.length - 1 : 0,
        executionTime: Math.round(endTime - startTime),
      },
    }));
  }, [state.startNode, state.endNode, state.grid, dijkstra, getShortestPath]);

  // Clear grid
  const clearGrid = useCallback(() => {
    if (state.isRunning) return;
    setState((prev) => ({
      ...prev,
      grid: initializeGrid(),
      startNode: null,
      endNode: null,
      isComplete: false,
      stats: { nodesVisited: 0, pathLength: 0, executionTime: 0 },
    }));
  }, [state.isRunning, initializeGrid]);

  // Clear path only
  const clearPath = useCallback(() => {
    if (state.isRunning) return;
    setState((prev) => {
      const newGrid = prev.grid.map((row) =>
        row.map((cell) => ({
          ...cell,
          isVisited: false,
          isPath: false,
          distance: Infinity,
          previousNode: null,
        })),
      );
      return { ...prev, grid: newGrid, isComplete: false };
    });
  }, [state.isRunning]);

  // Generate random maze
  const generateMaze = useCallback(() => {
    if (state.isRunning) return;
    setState((prev) => {
      const newGrid = prev.grid.map((row) =>
        row.map((cell) => ({
          ...cell,
          isWall: Math.random() < 0.3 && !cell.isStart && !cell.isEnd,
          isVisited: false,
          isPath: false,
          distance: Infinity,
          previousNode: null,
        })),
      );
      return { ...prev, grid: newGrid, isComplete: false };
    });
  }, [state.isRunning]);

  // Add sample start and end points
  const addSamplePoints = useCallback(() => {
    if (state.isRunning) return;
    setState((prev) => {
      const newGrid = prev.grid.map((row) => [...row]);
      if (prev.startNode) {
        newGrid[prev.startNode.row][prev.startNode.col].isStart = false;
      }
      if (prev.endNode) {
        newGrid[prev.endNode.row][prev.endNode.col].isEnd = false;
      }
      const startRow = Math.floor(ROWS / 4);
      const startCol = Math.floor(COLS / 4);
      const endRow = Math.floor((3 * ROWS) / 4);
      const endCol = Math.floor((3 * COLS) / 4);
      newGrid[startRow][startCol].isStart = true;
      newGrid[startRow][startCol].isWall = false;
      newGrid[endRow][endCol].isEnd = true;
      newGrid[endRow][endCol].isWall = false;
      return {
        ...prev,
        grid: newGrid,
        startNode: { row: startRow, col: startCol },
        endNode: { row: endRow, col: endCol },
        isComplete: false,
      };
    });
  }, [state.isRunning]);

  // Get cell class name
  const getCellClassName = useCallback((cell: Cell) => {
    let className =
      "w-4 h-4 border cursor-pointer transition-all duration-300 relative rounded-sm ";
    if (cell.isStart) {
      className +=
        "bg-green-500 shadow-lg shadow-green-500/50 border-green-400 ";
    } else if (cell.isEnd) {
      className += "bg-red-500 shadow-lg shadow-red-500/50 border-red-400 ";
    } else if (cell.isPath) {
      className +=
        "bg-yellow-400 shadow-lg shadow-yellow-400/50 border-yellow-300 ";
    } else if (cell.isVisited) {
      className +=
        "bg-cyan-400/80 shadow-sm shadow-cyan-400/30 border-cyan-300/50 ";
    } else if (cell.isWall) {
      className += "bg-gray-300 shadow-inner border-gray-400 ";
    } else {
      className +=
        "bg-gray-900 hover:bg-gray-800 border-gray-700 hover:border-gray-600 ";
    }
    return className;
  }, []);

  return (
    <div className="bg-black min-h-screen font-mono relative overflow-hidden">
      <div className="relative z-10 h-screen flex flex-col">
        {/* Top Navigation Bar */}
        <div className="flex items-center justify-between px-6 py-4 bg-gray-900/80 backdrop-blur-sm border-b border-gray-700">
          {/* Title */}
          <div className="flex items-center gap-4">
            <h1 className="text-2xl font-bold text-cyan-400 tracking-wider">
              DIJKSTRA
            </h1>
            <div className="text-gray-400 text-xs tracking-widest">
              PATHFINDING VISUALIZER
            </div>
          </div>

          {/* Controls */}
          <div className="flex items-center gap-4">
            {/* Mode Selection */}
            <div className="flex gap-1 bg-gray-800 p-1 rounded-lg border border-gray-600">
              <button
                onClick={() => setState((prev) => ({ ...prev, mode: "start" }))}
                className={`px-3 py-1.5 text-xs font-medium rounded ${
                  state.mode === "start"
                    ? "bg-green-500 text-black"
                    : "text-green-400 hover:bg-green-500/20"
                }`}
                disabled={state.isRunning}
              >
                START
              </button>
              <button
                onClick={() => setState((prev) => ({ ...prev, mode: "end" }))}
                className={`px-3 py-1.5 text-xs font-medium rounded ${
                  state.mode === "end"
                    ? "bg-red-500 text-black"
                    : "text-red-400 hover:bg-red-500/20"
                }`}
                disabled={state.isRunning}
              >
                TARGET
              </button>
              <button
                onClick={() => setState((prev) => ({ ...prev, mode: "wall" }))}
                className={`px-3 py-1.5 text-xs font-medium rounded ${
                  state.mode === "wall"
                    ? "bg-gray-300 text-black"
                    : "text-gray-300 hover:bg-gray-300/20"
                }`}
                disabled={state.isRunning}
              >
                WALLS
              </button>
            </div>

            {/* Run Button */}
            <button
              onClick={visualizeAlgorithm}
              className="px-6 py-2 text-sm font-medium text-cyan-400 border border-cyan-500/50 rounded hover:bg-cyan-500/10 disabled:opacity-30"
              disabled={state.isRunning || !state.startNode || !state.endNode}
            >
              {state.isRunning ? "RUNNING..." : "RUN DIJKSTRA"}
            </button>

            {/* Utility Buttons */}
            <div className="flex gap-1 bg-gray-800 p-1 rounded-lg border border-gray-600">
              <button
                onClick={clearPath}
                className="px-2 py-1.5 text-xs text-yellow-400 hover:bg-yellow-500/20 rounded"
                disabled={state.isRunning}
              >
                CLEAR
              </button>
              <button
                onClick={generateMaze}
                className="px-2 py-1.5 text-xs text-purple-400 hover:bg-purple-500/20 rounded"
                disabled={state.isRunning}
              >
                MAZE
              </button>
              <button
                onClick={addSamplePoints}
                className="px-2 py-1.5 text-xs text-blue-400 hover:bg-blue-500/20 rounded"
                disabled={state.isRunning}
              >
                DEMO
              </button>
              <button
                onClick={clearGrid}
                className="px-2 py-1.5 text-xs text-gray-400 hover:bg-gray-500/20 rounded"
                disabled={state.isRunning}
              >
                RESET
              </button>
            </div>
          </div>

          {/* Stats Dashboard */}
          <div className="bg-gray-800/80 border border-gray-600 rounded-lg p-3 ">
            <div className="text-cyan-400 text-xs text-center mb-2">STATS</div>
            <div className="grid grid-cols-2 gap-2 text-xs text-center">
              <div>
                <div className="text-gray-400">STATUS</div>
                <div className="font-medium text-cyan-400">
                  {state.isRunning
                    ? "RUNNING"
                    : state.isComplete
                      ? "DONE"
                      : "READY"}
                </div>
              </div>
              <div>
                <div className="text-gray-400">NODES</div>
                <div className="text-cyan-400">{state.stats.nodesVisited}</div>
              </div>
              <div>
                <div className="text-gray-400">PATH</div>
                <div className="text-yellow-400">{state.stats.pathLength}</div>
              </div>
              <div>
                <div className="text-gray-400">TIME</div>
                <div className="text-green-400">
                  {state.stats.executionTime}ms
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Main Grid */}
        <div className="flex-1 flex items-center justify-center p-4">
          <div className="flex flex-col items-center gap-3">
            {/* Legend */}
            <div className="flex gap-6 text-xs text-gray-400">
              <div className="flex items-center gap-2">
                <div className="w-3 h-3 bg-green-500 rounded"></div>
                <span>START</span>
              </div>
              <div className="flex items-center gap-2">
                <div className="w-3 h-3 bg-red-500 rounded"></div>
                <span>TARGET</span>
              </div>
              <div className="flex items-center gap-2">
                <div className="w-3 h-3 bg-gray-300 rounded"></div>
                <span>WALL</span>
              </div>
              <div className="flex items-center gap-2">
                <div className="w-3 h-3 bg-cyan-400 rounded"></div>
                <span>EXPLORED</span>
              </div>
              <div className="flex items-center gap-2">
                <div className="w-3 h-3 bg-yellow-400 rounded"></div>
                <span>PATH</span>
              </div>
            </div>

            {/* Grid */}
            <div className="relative">
              <div
                className="grid gap-px bg-gray-800 p-2 rounded-lg shadow-2xl select-none border border-gray-700"
                style={{ gridTemplateColumns: `repeat(${COLS}, 1fr)` }}
                onMouseUp={handleMouseUp}
                onMouseLeave={handleMouseUp}
              >
                {state.grid.map((row, rowIndex) =>
                  row.map((cell, colIndex) => (
                    <div
                      key={`${rowIndex}-${colIndex}`}
                      className={getCellClassName(cell)}
                      onMouseDown={() => handleMouseDown(rowIndex, colIndex)}
                      onMouseEnter={() => handleMouseEnter(rowIndex, colIndex)}
                      onDragStart={(e) => e.preventDefault()}
                    />
                  )),
                )}
              </div>
            </div>

            {/* Status Message */}
            <div className="text-center mt-2 text-sm">
              {!state.startNode && (
                <div className="text-yellow-400">
                  ▶ SELECT START MODE AND CLICK GRID
                </div>
              )}
              {state.startNode && !state.endNode && (
                <div className="text-yellow-400">
                  ◉ SELECT TARGET MODE AND CLICK GRID
                </div>
              )}
              {state.startNode &&
                state.endNode &&
                !state.isRunning &&
                !state.isComplete && (
                  <div className="text-cyan-400"> READY TO RUN DIJKSTRA</div>
                )}
              {state.isComplete && (
                <div className="text-green-400">✓ OPTIMAL PATH FOUND</div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
