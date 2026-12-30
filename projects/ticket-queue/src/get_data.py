"""Download the ServiceNow event log and put it back together.

The log is "Incident management process enriched event log" (Amaral, Fantinato and Peres, UCI Machine Learning Repository,
doi.org/10.24432/C57S4H, CC BY 4.0). It is read here from a public GitHub copy that was split at random into two files, so the two
halves are joined and put back in order. The row and ticket counts must match the ones UCI gives before anything is saved.
"""
import io
import pathlib
import urllib.request
import zipfile

import pandas as pd

BASE = "https://raw.githubusercontent.com/heroorkrishna/Incident-Impact-Prediction/f30bd3247e4344c48076a76f93c445ce07ba256e/"
OUT = pathlib.Path(__file__).resolve().parent.parent / "data"
KEEP = dict(ID="ticket", ID_status="state", count_reassign="reassigned", count_opening="reopened", count_updated="step", opened_time="opened", updated_at="logged",
            type_contact="contact", location="location", category_ID="category", user_symptom="symptom", Support_group="team", support_incharge="person")


def part(name):
    raw = urllib.request.urlopen(BASE + name + ".csv.zip", timeout=120).read()
    z = zipfile.ZipFile(io.BytesIO(raw))
    return pd.read_csv(z.open(name + ".csv"), low_memory=False)


def main():
    df = pd.concat([part("train"), part("test")], ignore_index=True)[list(KEEP)].rename(columns=KEEP)
    for c in ("opened", "logged"):
        df[c] = pd.to_datetime(df[c], format="%d-%m-%Y %H:%M")
    df = df.replace("?", None).sort_values(["ticket", "step", "logged"], kind="stable")
    df["seq"] = df.groupby("ticket").cumcount() + 1
    assert len(df) == 141_712 and df.ticket.nunique() == 24_918, "this is not the whole log"
    OUT.mkdir(exist_ok=True)
    df.to_csv(OUT / "events.csv", index=False)
    print(f"{len(df):,} events, {df.ticket.nunique():,} tickets, opened {df.opened.min():%b %d %Y} to {df.opened.max():%b %d %Y}")


if __name__ == "__main__":
    main()
