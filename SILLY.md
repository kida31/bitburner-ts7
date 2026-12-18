# Silly behaviour of Bitrunner

## `globalThis`

### Avoid `document` or `window` RAM cost

using `document` or `window` will cause RAM analysis to account for 25GB each. Using `globalThis["document"]` and `globalThis["window"]` will not be detected cost. Same for `React` and `ReactDOM`

### `globalThis` as namespace

Using `globalThis` as a namespace allows saving any arbitrary information across the game. `globalThis.blahblah = "HelloWorldPayload"`. TS will try to tell you it is read-only. Lies.

#### `globalThis.ns`

Saving a running scripts `ns` instance, allows re-using it for any synchronous function call, as long as the total usage does not exceed the total cost of the script. Easily achieved by preparing an nothing-Script that simply loads the functions with highest possible cost.

#### `globalThis.ns` in autocomplete

You can also use and trigger `ns` functions in autocomplete this way. It triggers everytime you hit "tab" on the relevant function


