# /// script
# requires-python = ">=3.10,<3.15"
# dependencies = ["marimo-studio==0.4.2"]
#
# [tool.marimo-studio]
# default = "dashboard"
# view_root = "studio"
# ///

import marimo

__generated_with = "0.25.2"
app = marimo.App()


@app.cell
def _():
    import marimo as mo
    return (mo,)


@app.cell
def _():
    received = 1250
    processed = 1225
    return processed, received


@app.cell
def completion(mo, processed, received):
    mo.md(f"# {processed / received:.1%}")
    return


@app.cell
def volume(mo, processed, received):
    mo.md(f"**{processed:,}** of **{received:,}** documents processed")
    return


@app.cell
def remaining(mo, processed, received):
    mo.md(f"**{received - processed:,}** documents awaiting processing")
    return


if __name__ == "__main__":
    app.run()
