import { Panel } from "../../components/layout/Panel"
import { SplitColumns } from "../../components/layout/SplitColumns"
import { KaiperInputs, KaiperParticles } from "./KaiperInputs"
import { KaiperExponentCard, KaiperResults } from "./KaiperResults"
import { KaiperProvider } from "./kaiperContext"

export const KaiperPage = () => (
  <KaiperProvider>
    <Panel title="Kaiper" tooltip="kaiper.panel">
      <SplitColumns
        layoutClass="xl:grid-cols-[minmax(0,1fr)_minmax(0,2fr)]"
        right={
          <>
            <KaiperParticles />
            <KaiperResults />
          </>
        }
      >
        <KaiperInputs />
        <KaiperExponentCard />
      </SplitColumns>
    </Panel>
  </KaiperProvider>
)
