# SRI RAM CITY – MEMBER REFERRAL TREE ARCHITECTURE

## 1. 1:2 Binary Referral Structure

The Sri Ram City membership plan is architected on a **1:2 binary referral topology**. Each member can sponsor direct members placed into two downstream branches: **LEFT** and **RIGHT**.

```
                       [SPONSOR / ROOT]
                       (SRC-MEM-0001)
                             |
             +---------------+---------------+
             |                               |
        [LEFT LEG]                      [RIGHT LEG]
      (SRC-MEM-0002)                  (SRC-MEM-0003)
             |                               |
       +-----+-----+                   +-----+-----+
       |           |                   |           |
    [LEFT]      [RIGHT]             [LEFT]      [RIGHT]
  (SRC-0004)  (SRC-0005)          (SRC-0006)  (SRC-0007)
```

---

## 2. Mathematical & Database Representation

The tree is stored in the `hierarchy_relationships` table using adjacency relationships with placement coordinates:

```sql
CREATE TABLE hierarchy_relationships (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    parent_user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    child_user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    level INTEGER NOT NULL DEFAULT 1,
    relationship_type VARCHAR(50) DEFAULT 'DIRECT', -- 'DIRECT' or 'INDIRECT'
    placement_side VARCHAR(10) NOT NULL, -- 'LEFT' or 'RIGHT'
    sponsor_code VARCHAR(50),
    is_active BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    CONSTRAINT unique_child_placement UNIQUE (child_user_id),
    CONSTRAINT chk_placement_side CHECK (placement_side IN ('LEFT', 'RIGHT'))
);
```

### Critical Integrity Constraints:
1. **Single Parent Rule:** A child can have only one direct placement parent in the tree (`UNIQUE(child_user_id)`).
2. **Binary Limit:** A parent can have at most one child on `LEFT` and one on `RIGHT`.
3. **Circular Reference Prevention:** A node cannot be assigned as a child of its own descendant. Validated at application layer before insert:
   ```python
   def check_circular_dependency(db: Session, parent_id: UUID, child_id: UUID):
       current = parent_id
       visited = set()
       while current:
           if current == child_id:
               raise AppException("Circular hierarchy relationship detected. Operation rejected.")
           visited.add(current)
           parent_rel = db.query(HierarchyRelationship).filter(
               HierarchyRelationship.child_user_id == current
           ).first()
           current = parent_rel.parent_user_id if parent_rel else None
   ```

---

## 3. Tree API Endpoint (`/api/v1/referrals/tree`)

### Recursive Tree Building Algorithm:
```python
@router.get("/tree")
def get_referral_tree(
    root_id: Optional[UUID] = None,
    max_depth: int = Query(4, ge=1, le=7),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user)
):
    target_user_id = root_id if (current_user.role == 'ADMIN' and root_id) else current_user.id

    def build_node(user_id: UUID, depth: int):
        user = db.query(User).filter(User.id == user_id).first()
        membership = db.query(Membership).filter(Membership.user_id == user_id).first()
        plan = membership.plan if membership else None

        children = db.query(HierarchyRelationship).filter(
            HierarchyRelationship.parent_user_id == user_id,
            HierarchyRelationship.is_active.is_(True)
        ).all()

        left_node = None
        right_node = None

        if depth < max_depth:
            for rel in children:
                if rel.placement_side == "LEFT" and not left_node:
                    left_node = build_node(rel.child_user_id, depth + 1)
                elif rel.placement_side == "RIGHT" and not right_node:
                    right_node = build_node(rel.child_user_id, depth + 1)

        return {
            "user_id": str(user.id),
            "full_name": user.full_name,
            "membership_number": membership.membership_number if membership else "N/A",
            "tier": plan.tier if plan else "Standard",
            "current_stage": membership.current_stage if membership else 1,
            "status": membership.status if membership else "INACTIVE",
            "left_child": left_node,
            "right_child": right_node,
            "direct_count": len(children)
        }

    return APIResponse(success=True, data=build_node(target_user_id, 1))
```

---

## 4. Frontend Tree Dashboard UX Specifications

- **Node Visuals:** Circular badge styled with Midnight Navy (`#071827`) and Champagne Gold border (`#C6A15B`).
- **Stage Indicators:** Gold stars or step numerals (1 to 7) indicating stage status.
- **Node Inspector Card:** Clicking any node reveals:
  - Full Name & Member ID
  - Sponsor Name & Sponsor Code
  - Assigned Scheme Tier
  - Verified Payment Contributions
  - Current Stage & Qualification Date
  - Left Branch Count & Right Branch Count

