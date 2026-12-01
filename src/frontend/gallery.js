import { Label } from './lib/label.js';
import { Button } from './lib/button.js';
import { ToggleButton } from './lib/toggle-button.js';
import { CheckButton } from './lib/check-button.js';
import { Switch } from './lib/switch.js';
import { Entry } from './lib/entry.js';
import { SpinButton } from './lib/spin-button.js';
import { Scale } from './lib/scale.js';
import { ProgressBar } from './lib/progress-bar.js';
import { Spinner } from './lib/spinner.js';
import { DropDown } from './lib/drop-down.js';
import { ListBox } from './lib/list-box.js';
import { ActionRow } from './lib/action-row.js';
import { ToastOverlay } from './lib/toast-overlay.js';
import { loadTemplate, localise as _ } from './lib/files.js';

// The demo's page: each of the lib's widgets, in groups down a column, as
// in a libadwaita preferences page. html/gallery.html lays them out, and
// app.css styles it.
export class Gallery {

    // Toasts, at the bottom of the window, for the buttons below.

    toasts = new ToastOverlay();

    // Buttons

    buttonsHeading = new Label(_("Buttons"), ['heading']);

    regular = new Button(_("Regular"));

    flat = new Button(_("Flat"), "", () => { }, ["flat"]);

    suggested = new Button(_("Suggested"), "", () => { }, ["suggested-action"]);

    destructive = new Button(_("Destructive"), "", () => this.delete(), ["destructive-action"]);

    bold = new ToggleButton(_("Bold"), "actions/format-text-bold-symbolic.svg", () => { }, true, ["flat"]);

    italic = new ToggleButton(_("Italic"), "actions/format-text-italic-symbolic.svg", () => { }, false, ["flat"]);

    underline = new ToggleButton(_("Underline"), "actions/format-text-underline-symbolic.svg", () => { }, false, ["flat"]);

    star = new Button(_("Star"), "status/starred-symbolic.svg", () => { }, ["circular"]);

    send = new Button(_("Send"), "actions/mail-send-symbolic.svg", () => {
        this.toasts.addToast(_("Message sent"));
    }, ["circular", "suggested-action"]);

    // Printing

    printingHeading = new Label(_("Printing"), ['heading']);

    printing;

    notify = new Switch(_("Notify When Done"), () => { }, true);

    printStatus = new Label(_("Not printed"), ['dim-label']);

    printBusy = new Spinner(false);

    print = new Button(_("Print"), "", () => this.startPrinting(), ["suggested-action"]);

    // Account

    accountHeading = new Label(_("Account"), ['heading']);

    name = new Entry(_("Name"), (text) => {
        this.signIn.sensitive = !!text.trim();
    }, () => this.signIn.activate(), "", false, _("Name"));

    password = new Entry(_("Password"), () => { }, () => this.signIn.activate(), "", true, _("Password"));

    remember = new CheckButton(_("Remember me"));

    status = new Label(_("Not signed in"), ['dim-label']);

    busy = new Spinner(false);

    signIn = new Button(_("Sign In"), "", () => {
        this.signIn.sensitive = false;
        this.busy.spinning = true;
        this.status.text = _("Signing in…");

        setTimeout(() => {
            this.busy.spinning = false;
            this.signIn.sensitive = true;
            this.status.text = _("Signed in");
        }, 1500);
    }, ["suggested-action"]);

    // Progress

    progressHeading = new Label(_("Progress"), ['heading']);

    progress = new ProgressBar(0.3, _("Progress"));

    percent = new Label("30%", ['dim-label', 'numeric']);

    scale = new Scale(0, 100, 1, (value) => {
        this.progress.fraction = value / 100;
        this.percent.text = `${value}%`;
    }, 30, _("Progress"));

    constructor() {
        const bothSides = new CheckButton();

        this.printing = new ListBox([
            new ActionRow(_("Paper Size"), "", [
                new DropDown(["A4", "A5", _("Letter"), _("Legal")], () => { }, 0, _("Paper Size")),
            ]),
            new ActionRow(_("Copies"), "", [
                new SpinButton(1, 99, 1, () => { }, 1, 0, _("Copies")),
            ]),
            new ActionRow(_("Print Both Sides"), "", [], bothSides, [bothSides]),
            new ActionRow(_("Notify When Done"), _("Show a notification when the job has printed"), [this.notify], this.notify),
        ]);

        this.signIn.sensitive = false;
    }

    // Pretends to delete something, with a toast to undo it from.
    delete() {
        this.toasts.addToast(_("Item deleted"), _("Undo"), () => {
            this.toasts.addToast(_("Item restored"));
        });
    }

    // Prints for a moment, and then, if Notify When Done is on, says so in
    // a notification whose Print Again button prints again.
    startPrinting() {
        this.print.sensitive = false;
        this.printBusy.spinning = true;
        this.printStatus.text = _("Printing…");

        setTimeout(() => this.donePrinting(), 2000);
    }

    donePrinting() {
        this.print.sensitive = true;
        this.printBusy.spinning = false;
        this.printStatus.text = _("Printed");

        if (this.notify.active) {
            app.notifications.send('printed', {
                title: _("Document Printed"),
                body: _("Your document has finished printing"),
                icon: 'printer-symbolic',
                buttons: [{ label: _("Print Again"), onClicked: () => this.startPrinting() }],
                onClicked: () => { this.printStatus.text = _("Printed, and seen"); },
            });
        }
    }

    async onBind(element) {
        element.innerHTML = await loadTemplate("html/gallery.html");
    }
}
