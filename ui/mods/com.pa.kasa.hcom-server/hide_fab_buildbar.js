(function () {
    if (!model || !model.buildSet)
        return;

    var targetTowers = [
        "/pa/units/addon/fab_tower/fab_tower.json",
        "/pa/units/addon/adv_fab_tower/adv_fab_tower.json"
    ];

    function updateBuildbar() {
        var buildSet = model.buildSet();

        if (!buildSet)
            return;

        var specs = _.keys(buildSet.selectedSpecs() || {});

        var hide = specs.length > 0 && _.every(specs, function (spec) {
            var cleanSpec = spec.replace(/\.(player|ai)$/, '');
            return _.includes(targetTowers, cleanSpec);
        });

        $('.div_build_bar_menu_cont, .div_build_bar_tab_cont').toggle(!hide);
    }

    model.buildSet.subscribe(function (buildSet) {
        if (!buildSet)
            return;

        buildSet.selectedSpecs.subscribe(updateBuildbar);
        updateBuildbar();
    });

    if (model.buildSet()) {
        model.buildSet().selectedSpecs.subscribe(updateBuildbar);
        updateBuildbar();
    }
})();