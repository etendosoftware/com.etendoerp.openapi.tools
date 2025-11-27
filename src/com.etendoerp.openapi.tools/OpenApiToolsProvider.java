package com.etendoerp.openapi.tools;

import org.openbravo.client.kernel.BaseComponentProvider;
import org.openbravo.client.kernel.Component;
import org.openbravo.client.kernel.ComponentProvider;

import javax.enterprise.context.ApplicationScoped;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;

/**
 * Component Provider for OpenAPI Tools module.
 */
@ApplicationScoped
@ComponentProvider.Qualifier(OpenApiToolsProvider.ETAPI_COMPONENT_TYPE)
public class OpenApiToolsProvider extends BaseComponentProvider {
    public static final String ETAPI_COMPONENT_TYPE = "ETAPIT_ComponentProvider";

    @Override
    public Component getComponent(String componentId, Map<String, Object> parameters) {
        throw new IllegalArgumentException("Component id " + componentId + " not supported.");
    }

    @Override
    public List<ComponentResource> getGlobalComponentResources() {
        final List<ComponentResource> globalResources = new ArrayList<>();
        globalResources.add(createStaticResource(
                "web/com.etendoerp.openapi.tools/js/etapit-tools.js", false
        ));
        return globalResources;
    }

}
