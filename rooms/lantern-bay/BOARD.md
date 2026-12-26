# Player areas, pieces and camera controls

Start [Lantern Table](TABLETOP.md) and press **B** in practice. The workshop is a separate, local demonstration. It preserves the harbor position. Press **B** again to return. Online games expose actions from the active rules adapter.

## Try the pieces

1. Click the deck and choose **Deal**. Every chair receives a card. Press **3** to see your own area, then select a card and press **I**. The back of a concealed card contains no face or text. Use **Esc** to leave inspection.
2. Try **Rearrange**, **Buy** or **Discard**. The card flies to the next slot. Select the deck to draw, shuffle or reset the workshop.
3. Press **2**. Select the die and choose **Roll** or **Tray**. Try **Stack** on the coin, then **Count**. Select a stacked coin to remove it. **Pass** moves the turn marker. Other pieces demonstrate spinning, opening, closing, scoring, capturing, rotating, transforming and upgrading.
4. For the network example, enable the Cargo expansion when hosting. Select the deck to draw, your die to roll and your card to reveal when the server offers the action. Remote players can inspect the back until you reveal it. Spectators and replay viewers have no actions.

The die and wheel animations present the chosen result. A game server determines every online draw, roll and purchase. [Workshop logic](bay/tabletop/board/workshop.gd) uses its own deterministic practice deck.

| Control | View |
| --- | --- |
| 1 or Space from another view | Return to your seat. Space from seated toggles the original board lean. |
| 2 | Overhead view of the table |
| 3 | Your personal area |
| 4, then [ or ] | Other seats in order |
| 5 | Follow the active piece |
| 6 | Cinematic sweep, stationary under reduced motion |
| I or double click | Inspect a component |
| +, − or wheel | Adjust magnification |
| L or middle click | Look around from the chair |
| Controls → Play | Choose a seat, automatic tracking and transition timing. A spectator also gets an elevated viewing camera. |

## Size the room once for each game

Set these fields in the game's own **table.json**. All dimensions are centimetres. Changes made under Controls → Room in practice reset the practice layout.

| Field under layout | Values |
| --- | --- |
| shape | round, oval, rectangle or hexagon |
| seating | even, opposite, adjacent or teams. Opposite alternates seats between halves. Teams groups two blocks of consecutive seats. The rules adapter assigns team membership separately. |
| boardRadiusCm | 25–120, default 49. Set it to the radius of the smallest circle that encloses the shared board. |
| personalWidthCm, personalDepthCm | 24–90 and 12–52, default 32 and 16 |
| zones | Ordered list of hand, board, resources, purchases, deck, discard, objectives, score, abilities and dice. Occupied zones take space first. |

The [layout code](bay/tabletop/room_set.gd) calculates the minimum rim for the player areas and chair spacing. It reshapes the Blender table mesh and its trim, preserves the pedestal and aligns avatar, listener, voice and player area with the viewer's seat. The game adapter works in a centered 49 cm radius board space. Use **room.decor.game_factor** for distances measured in the world. Keep physical pieces within the allocated zones. For unusual counts or large hands, check visibility at every seat and provide a scrollable hand or page selector in the game adapter.

The **camera** object exposes **autoFollow** (default false), **transition** (seconds), **minZoom** and **maxZoom**. Call `room.board.camera("opponent", seat)` for a canonical zero-based seat. Use `room.board.track(node)` on an accepted visible action to direct both the camera and nearby avatars. This never moves the listener. Keep tracking opt-in.

## Connect a game adapter

Include components in a player's board view. Each ID identifies one instance and remains stable across moves. An opaque ID for a concealed slot must never encode its contents. All information passes through [server visibility filtering](tabletop/visibility.cjs) before transmission.

```js
return {
  ...visibleState,
  components: [
    {id:"draw",kind:"deck",zone:"center",seat:-1,visibility:"faceDown"},
    {id:"hand-slot-3",kind:"card",zone:"hand",seat:3,visibility:"private",
      showBack:true,title:"North star",value:4,color:"245569",
      cue:"draw",from:"draw",rules:"Advance four spaces."},
    {id:"brass",kind:"token",zone:"resources",seat:3,
      visibility:"public",value:2,material:"metal"}
  ],
  componentActions: seat===3 && canSpend
    ? [{component:"brass",label:"Spend",move:{kind:"spend",amount:1}}]
    : []
};
```

- Use **seat** −1 and **zone** center for the common area. Coordinates **x** and **z** are optional. Coincident center coordinates stack pieces. Seat-owned components snap into personal areas, sorted by zone order and then component order. Decks, discards, resources and scores stack.
- [Models](bay/tabletop/board/models.gd) cover card, deck, token, die, tile, wheel, container, tracker, marker and pawn. Supply short **title**, **value** and optional **rules**. The optional **angle** is in degrees. For a container set **open**. New shapes belong in a trusted local factory. Never load a scene from a network path.
- [Motion](bay/tabletop/board/flight.gd) accepts **cue** values including deal, draw, flip, reveal, shuffle, spin, roll, open and close. Set **from** to the source ID for a new instance. Increment **serial** for a repeated result that needs a fresh animation. Configure **seconds**, **liftCm**, **effect** and **material** for visible pieces. The next change supersedes an unfinished flight. Initial and restored views land silently.
- [Action controls](bay/tabletop/board/desk.gd) display up to six contextual actions per piece. Keep labels short. Validate the move again on the server regardless of the displayed controls. Never expose a private role through its available actions, piece effects, sounds or identifiers.

Run the following from **rooms/lantern-bay** after importing the project.

```sh
godot --headless --path bay --script "$PWD/tests/board.gd"
```

The test exercises table geometry, seat and voice placement, real pointer selection, components, interrupted animations, cameras and read-only views. Test both a real desktop window and the target multiplayer game before release.
