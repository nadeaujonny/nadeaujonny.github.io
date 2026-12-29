"""Run with: python3 -m pytest tests   (no data download needed)"""
import itertools
import pathlib
import sys

import numpy as np

sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent.parent / "src"))
import inventory as inv
import methods as m

RNG = np.random.default_rng(3)
Y = RNG.poisson(.4, (60, 30)) * RNG.integers(1, 5, (60, 30)).astype(float)


def slow_sim(demand, targets, lead):
    """The same policy written the long way: one part, orders kept in a dictionary by arrival month."""
    on_hand, back, due = targets[0], 0, {}
    shipped = total = 0; stock = []
    for t, d in enumerate(demand):
        if t > 0:  # end of month t-1: order up to target, arriving at the start of month t-1+1+lead
            position = on_hand - back + sum(q for when, q in due.items() if when >= t)
            due[t + lead] = due.get(t + lead, 0) + max(targets[t] - position, 0)
        on_hand += due.pop(t, 0)
        clear = min(on_hand, back); on_hand -= clear; back -= clear
        ship = min(on_hand, d); on_hand -= ship; back += d - ship
        if t > lead:
            shipped += ship; total += d; stock.append(on_hand)
    return total, shipped, np.mean(stock)


def test_simulation_matches_longhand():
    for lead in (1, 2, 3):
        start = 14
        S = np.ceil(4 * m.moving_average(Y, 12)[:, start:30])
        fast = inv.simulate(Y, S, start, lead)
        for i in range(len(Y)):
            assert np.allclose([v[i] for v in fast], slow_sim(Y[i, start:], S[i], lead))


def test_no_method_sees_the_future():
    t = 22
    changed = Y.copy(); changed[:, t:] = RNG.integers(0, 50, changed[:, t:].shape)
    for f in (m.zero, m.naive, lambda y: m.moving_average(y, 6), lambda y: m.ses(y, .1), lambda y: m.croston(y, .1),
              lambda y: m.croston(y, .1, True), lambda y: m.tsb(y, .1, .1)):
        assert np.array_equal(f(Y)[:, :t + 1], f(changed)[:, :t + 1], equal_nan=True)
    a, b = (m.lookup_targets(y, 18, t + 1, 3, [.9])[.9] for y in (Y, changed))
    assert np.array_equal(a, b)


def test_croston_by_hand():
    y = np.array([[0, 0, 4, 0, 0, 0, 4, 0, 0, 0, 4, 0] + [0, 0, 6, 0]], float)
    # start: size 4, gap 12/3 = 4. Counting from month 13, the sale of 6 comes in the 3rd month.
    f = m.croston(y, .5)[0]
    assert f[12] == 1 and f[14] == 1                       # unchanged until a sale
    assert np.isclose(f[15], (4 + .5 * 2) / (4 + .5 * -1)) # size 5, gap 3.5
    assert np.isclose(m.croston(y, .5, True)[0][15], .75 * f[15])


def test_tsb_fades_when_sales_stop():
    y = np.array([[2.] * 12 + [0] * 12])
    f = m.tsb(y, .1, .2)[0]
    assert np.isclose(f[12], 2) and np.isclose(f[24], 2 * .8 ** 12)
    assert np.isclose(m.croston(y, .2)[0][24], 2)           # Croston never notices


def test_resampled_history_is_exact():
    w = np.array([[0, 0, 1, 3], [2, 2, 2, 2]], float)
    pmf = inv.empirical_pmf(w, 3)
    want = np.zeros(10)
    for c in itertools.product(w[0].astype(int), repeat=3):
        want[sum(c)] += 1 / 64
    assert np.allclose(pmf[0], want) and np.isclose(pmf[1, 6], 1)


def test_nb_target_is_the_smallest_that_works():
    from scipy import stats
    S = inv.nb_target(np.array([3.]), np.array([9.]), .9)[0]
    r = 9 / 6
    cdf = lambda k: stats.nbinom.cdf(k, r, r / (r + 3))
    assert cdf(S) >= .9 > cdf(S - 1)


def test_lookup_is_the_quantile_of_similar_past_cases():
    t, h, p = 25, 3, .8
    got = m.lookup_targets(Y, t, t + 1, h, [p])[p][:, 0]
    key = m.lookup_key(Y, t)
    for i in range(0, 60, 7):
        cases = [Y[j, u:u + h].sum() for u in range(12, t - h + 1) for j in range(60) if m.lookup_key(Y, u)[j] == key[i]]
        assert (np.array(cases) <= got[i]).mean() >= p or not cases
        assert not cases or (np.array(cases) < got[i]).mean() < p
