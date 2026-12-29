"""Replay each part month by month under an order-up-to policy and measure fill rate against stock held.

Timing: at the end of each month, review and order up to the target S. The order takes LEAD full months, so
one placed at the end of month t-1 arrives at the start of month t + LEAD. The next chance to order arrives a
month after that, so S has to cover PROTECT = LEAD + 1 months of demand. Within a month: receive, clear
backorders, ship demand, backorder what is missing.
"""
import numpy as np
from scipy import stats

LEAD = 2
PROTECT = LEAD + 1


def nb_target(mean, var, p):
    """Smallest whole S with P(demand <= S) >= p, negative binomial (Poisson when variance is not above the mean)."""
    mean = np.maximum(mean, 1e-9)
    var = np.maximum(var, mean * 1.0001)
    r = mean ** 2 / (var - mean)
    return stats.nbinom.ppf(p, r, r / (r + mean))


def empirical_pmf(window, periods):
    """Exact distribution of the sum of `periods` months drawn at random from `window` (parts x months)."""
    n, k = window.shape
    top = int(window.max())
    pmf = np.zeros((n, top + 1))
    np.add.at(pmf, (np.repeat(np.arange(n), k), window.astype(int).ravel()), 1 / k)
    size = periods * top + 1
    ft = np.fft.rfft(pmf, size, axis=1) ** periods
    return np.clip(np.fft.irfft(ft, size, axis=1), 0, None)


def simulate(y, target, start, lead=LEAD):
    """target[:, j] is S set at the end of month start-1+j. Returns units demanded, units shipped on time and
    month-end stock per part, counted once the first order has had time to arrive."""
    n, m = y.shape
    on_hand = target[:, 0].copy()
    pipeline = [np.zeros(n) for _ in range(lead + 1)]
    demand = np.zeros(n); short = np.zeros(n); stock = np.zeros(n); months = 0
    back = np.zeros(n)
    for j, t in enumerate(range(start, m)):
        if j:  # review at the end of the previous month
            position = on_hand - back + sum(pipeline)
            pipeline[-1] = pipeline[-1] + np.maximum(target[:, j] - position, 0)
        arrive = pipeline.pop(0); pipeline.append(np.zeros(n))
        on_hand = on_hand + arrive
        fill = np.minimum(on_hand, back); on_hand = on_hand - fill; back = back - fill
        ship = np.minimum(on_hand, y[:, t]); miss = y[:, t] - ship
        on_hand = on_hand - ship; back = back + miss
        if j > lead:
            demand += y[:, t]; short += miss; stock += on_hand; months += 1
    return demand, demand - short, stock / months
