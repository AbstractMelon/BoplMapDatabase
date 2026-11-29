# Sprite

These are the properties and functions of the `Sprite` type.

## Base Properties

### Position
The current position of the sprite
```lua
x, y = mySprite.GetPos() -- returns a Vec2
```

```lua
mySprite.SetPos(number x, number y)
```

### Z index
The Z index (depth) of the sprite
```lua
number mySprite.GetZ()
```

```lua
mySprite.SetZ(number z)
```

### Height
The height of the sprite
```lua
number mySprite.GetHeight()
```

```lua
mySprite.SetHeight(number height)
```

### Width
The width of the sprite
```lua
number mySprite.GetWidth()
```

```lua
mySprite.SetWidth(number width)
```

### Rotation
The rotation of the sprite
```lua
number mySprite.GetRot()
```

```lua
mySprite.SetRot(number angle)
```

### Color
The sprite's color
```lua
table mySprite.GetColor() -- returns a table in the format {number redComponent, number greenComponent, number blueComponent, number alphaComponent}
```

```lua
mySprite.SetColor(numer R, number G, number B, number A)
```

## Info Functions

### Get Image Path
The path to the sprite's image in the map zip
```lua
string mySprite.GetImagePath()
```

### Get Pixel Perfect
`true` if the sprite was set to be pixel perfect when it was created, and `false` otherwise
```lua
bool mySprite.GetPixelPerfect()
```

### Get Class Type
Returns "Sprite"
```lua
string mySprite.GetClassType()
```

## Active Functions

### Destroy
Destroys the sprite
```lua
mySprite.Destroy()
```

### Set Active
Set the sprite to either be active or inactive
```lua
mySprite.SetActive(bool enabled)
```

### Is Active
`true` if the sprite is currently active, and `false` otherwise.
```lua
bool mySprite.IsActive()
```

## See also
Also see the `SpawnSprite()` function in [Spawn functions](./spawn-functions.md), and the `GetAllSprites()` function in [Raycast/Getter Functions](./raycast-functions.md).