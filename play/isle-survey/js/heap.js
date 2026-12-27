/** A small priority queue: always gives back the item with the lowest cost. */
export class Heap {
    items = [];
    costs = [];
    get size() {
        return this.items.length;
    }
    push(item, cost) {
        const { items, costs } = this;
        let i = items.length;
        items.push(item);
        costs.push(cost);
        while (i > 0) {
            const up = (i - 1) >> 1;
            if (costs[up] <= cost)
                break;
            items[i] = items[up];
            costs[i] = costs[up];
            i = up;
        }
        items[i] = item;
        costs[i] = cost;
    }
    pop() {
        const { items, costs } = this;
        const first = items[0];
        const item = items.pop();
        const cost = costs.pop();
        const n = items.length;
        if (n > 0) {
            let i = 0;
            for (;;) {
                let next = i * 2 + 1;
                if (next >= n)
                    break;
                if (next + 1 < n && costs[next + 1] < costs[next])
                    next++;
                if (costs[next] >= cost)
                    break;
                items[i] = items[next];
                costs[i] = costs[next];
                i = next;
            }
            items[i] = item;
            costs[i] = cost;
        }
        return first;
    }
}
