"""Pure three-way merge; used by the atomic Odoo exchange and unit tests."""
FIELDS = ('name', 'customer', 'owner', 'status', 'dueDate')


def merge(base, local, remote):
    if base is None:
        conflicts = [key for key in FIELDS if local[key] != remote[key]]
        return dict(remote), conflicts
    result, conflicts = {}, []
    for key in FIELDS:
        if local[key] == remote[key] or remote[key] == base[key]:
            result[key] = local[key]
        elif local[key] == base[key]:
            result[key] = remote[key]
        else:
            conflicts.append(key)
            result[key] = remote[key]
    return result, conflicts
