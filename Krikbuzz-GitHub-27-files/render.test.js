import { test } from "node:test";
import assert from "node:assert/strict";
import { createServer } from "vite";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
test("Match centre renders the available figures and navigation", async () => {
  const vite = await createServer({
    server: { middlewareMode: true, hmr: false },
    optimizeDeps: { noDiscovery: true },
    appType: "custom",
  });
  try {
    const {
      default: Centre,
      Card,
      Squad,
      Stats,
    } = await vite.ssrLoadModule("/Centre.jsx");
    const i = {
      name: "Australia Inning 1",
      bat: [["Travis Head", 48, 68, 5, 0, 70.59]],
      bowl: [["Kyle Jamieson", 11, 2, 37, 2]],
    };
    const m = {
      id: "intl-test",
      details: true,
      teams: ["Australia", "New Zealand"],
      international: true,
      score: "81/3",
      innings: [{ inning: i.name, r: 81, w: 3, o: 29 }],
      status: "Day 1: Stumps",
    };
    const render = (el, props) =>
      renderToStaticMarkup(React.createElement(el, props));
    const page = render(Centre, { m });
    for (const text of [
      "Head-to-head",
      "Stumps",
      "Match info",
      "Activity",
      "Ask AI",
      "Scorecard",
      "Analysis",
      "Stats",
      "Squads",
      "Overview",
      "2.79",
    ])
      assert.ok(page.includes(text), text);
    const card = render(Card, { i, index: 0 });
    for (const text of ["Travis Head", "Kyle Jamieson", "3.36", "70.59"])
      assert.ok(card.includes(text));
    assert.match(
      render(Squad, {
        rows: [{ name: "Australia", players: [["Travis Head", "Batsman"]] }],
      }),
      /Batsman/,
    );
    assert.match(render(Stats, { i }), /Boundary runs/);
  } finally {
    await vite.close();
  }
});
