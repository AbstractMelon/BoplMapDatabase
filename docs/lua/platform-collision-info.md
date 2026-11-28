# Platform Collision Info

The properties that `PlatformCollisionInfo` objects contain. See the `GetAllPlatformsCollisionsThatTouched(Platform)` and `GetAllPlatformCollisionsThatHappened()` functions in [Raycast/Getter Functions](./raycast-functions.md).

### Get New Platform
When used with `GetAllPlatformsCollisionsThatTouched(Platform)`, returns the platform that wasn't the one that you passed in to the function. For example, if you were using `GetAllPlatformsCollisionsThatTouched(boulder)` to see when a boulder touched a wall, `GetNewPlatform()` would always give you the wall platform and not the boulder platform.
```lua
Platform platformCollision.GetNewPlatform()
```

### Get Collider Platform
Returns the platform object that was marked as the "collider" platform by the game out of the collider platform/collidee platform pair.
```lua
Platform platformCollision.GetColliderPlatform()
```

### Get Collidee Platform
Returns the platform object that was marked as the "collidee" platform by the game out of the collider platform/collidee platform pair.
```lua
Platform platformCollision.GetCollideePlatform()
```

### Get Contact Point
Returns the point where the collision happened.
```lua
x, y = platformCollision.GetContactPoint() -- Returns a Vec2
```

### Get Collision Normal Vector
Gets the normal vector of the collision.
```lua
normal_vec_x, normal_vec_y = platformCollision.GetCollisionVecNormal() -- Returns a Vec2
```
### Get Impact Velocity
Gets the impact velocity of the collision, as a `Vec2`
```lua
x_impact_vel, y_impact_vel = platformCollision.GetImpactVelocity() -- Returns a Vec2
```

### Get Penetration
Returns how deep the collision penetrated
```lua
number platformCollision.GetPenetration()
```

### Get Layer Number
Gets the layer number that the collision happened on.
```lua
number platformCollision.GetLayerNumber()
```

### Get Class Type
returns "PlatformCollisionInfo"
```lua
string platformCollision.PlatformCollisionInfo()
```