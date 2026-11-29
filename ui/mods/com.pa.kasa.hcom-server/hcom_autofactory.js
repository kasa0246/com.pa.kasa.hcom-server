
var energyAutoFactory = (function () {
    "use strict";

    var gameType;

    var UNITS = {
        ENERGY: '/pa/units/land/energy_plant/energy.json',
        ENERGY_ADV: '/pa/units/land/energy_plant_adv/energy_adv.json',
        ENERGY_ADV_2: '/pa/units/land/energy_plant_adv/energy_adv_2.json',
        ENERGY_ADV_3: '/pa/units/land/energy_plant_adv/energy_adv_3.json',
        REFINED_METAL: '/pa/units/addon/adv_metal_generator/refined_metal.json'
    };

    // Select factories matching the specified unit types.
    // Required filters use false; excluded filters use true.
    function queueFactories(required, excluded, unitPath) {

        api.select.allIdleFactories();

        // Apply required classifications.
        for (var i = 0; i < required.length; i++) {
            api.select.fromSelectionWithTypeFilter(
                required[i],
                null,
                false
            );
        }

        // Exclude unwanted classifications.
        for (var j = 0; j < excluded.length; j++) {
            api.select.fromSelectionWithTypeFilter(
                excluded[j],
                null,
                true
            );
        }

        engine.call('set_order_state', 'build', 'continuous');

        var type = unitPath;

        if (gameType === "Galactic War") {
            type += ".player";
        }

        api.unit.build(type, 1, false);

        api.select.empty();
    }


    function update() {

        if (gameType === undefined) {
            gameType = model.gameType();
        }

        if (
            energyAutoFactory.active &&
            !model.hasSelection() &&
            model.maxEnergy() > 0 &&
            model.gameOver() === false &&
            model.paused() === false
        ) {

            // BASIC ENERGY PLANT
            // Factory + Basic + EnergyProduction
            // Exclude landing capsules (NoBuild).

            queueFactories(
                ['Factory', 'Basic', 'EnergyProduction'],
                ['NoBuild'],
                UNITS.ENERGY
            );


            // ADVANCED ENERGY PLANT
            // Factory + Advanced + EnergyProduction + Custom58 + FabAdvBuild.

            queueFactories(
                ['Factory', 'Advanced', 'EnergyProduction',
                 'Custom58', 'FabAdvBuild'],
                [],
                UNITS.ENERGY_ADV
            );


            // ADVANCED ENERGY PLANT 2
            // No Custom58 and no FabAdvBuild.

            queueFactories(
                ['Factory', 'Advanced', 'EnergyProduction'],
                ['Custom58', 'FabAdvBuild'],
                UNITS.ENERGY_ADV_2
            );


            // ADVANCED ENERGY PLANT 3
            // No Custom58, but retains FabAdvBuild.

            queueFactories(
                ['Factory', 'Advanced', 'EnergyProduction',
                 'FabAdvBuild'],
                ['Custom58'],
                UNITS.ENERGY_ADV_3
            );


            // LANDING CAPSULE
            // Factory + Basic + EnergyProduction + Custom58 + NoBuild.

            queueFactories(
                ['Factory', 'Basic', 'EnergyProduction', 'Custom58', 'NoBuild'],
                [],
                UNITS.ENERGY_ADV
            );


            // ADVANCED METAL GENERATOR
            // Factory + Advanced + MetalProduction.

            queueFactories(
                ['Factory', 'Advanced', 'MetalProduction'],
                [],
                UNITS.REFINED_METAL
            );
        }

        setTimeout(update, 5000);
    }


    return {
        active: true,
        update: update
    };

})();


// Start the update cycle.
setTimeout(energyAutoFactory.update, 5000);
