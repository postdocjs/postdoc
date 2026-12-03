---
title: Configuration
---

# Configuration options

## `influence`

```js
influence: 'ideal'
```

But in simple substances the influence of one Monad upon another is only ideal … For since one created Monad cannot have any physical influence upon the inner being of another, it is only by this means that the one can be dependent upon the other. (§51)

## `plenum`

For all is a plenum (and thus all matter is connected together) and in the plenum every motion has an effect upon distant bodies in proportion to their distance … Wherefore it follows that this inter-communication of things extends to any distance, however great. (§61)

## `subdivision`

Each portion of matter is not only infinitely divisible, as the ancients observed, but is also actually subdivided without end, each part into further parts, of which each has some motion of its own. (§65)

## Example

```js
import { defineConfig } from 'monadology';

export default defineConfig({
  influence: 'ideal',
  plenum: true,
  subdivision: Infinity
});
```
