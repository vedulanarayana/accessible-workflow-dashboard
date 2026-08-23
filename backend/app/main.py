import asyncio
import random
import time
from pathlib import Path
from typing import Dict, List

from fastapi import FastAPI, HTTPException
from fastapi.responses import HTMLResponse
from fastapi.staticfiles import StaticFiles

from app.dag.graph import DAG
from app.dag.topological_sort import KahnTopologicalSort
from app.state.state_manager import StateManager
from app.state.wal import WriteAheadLog
from app.retry.retry_manager import RetryManager
from app.worker.dispatcher import WorkerDispatcher
from app.config import STATE_DB, WAL_FILE

app = FastAPI(title="Workflow Orchestration Engine")

wal = WriteAheadLog(str(WAL_FILE))
state_manager = StateManager(STATE_DB, wal)
retry_manager = RetryManager(state_manager)
dispatcher = WorkerDispatcher(state_manager, retry_manager)

workflows: Dict[str, DAG] = {}
demo_workflow_id: str = None

FRONTEND_DIST = Path(__file__).resolve().parent.parent / "frontend_dist"


def default_task_executor(node):
    time.sleep(random.uniform(0.4, 1.2))
    if random.random() < 0.35:
        raise RuntimeError("connection reset while contacting upstream service")
    return True


def _seed_demo_workflow() -> DAG:
    dag = DAG()
    ids = {}

    def add(name, deps=None):
        node = dag.add_node(name)
        ids[name] = node.task_id
        for dep in deps or []:
            node.dependencies.append(ids[dep])
        return node

    add("extract_orders")
    add("extract_inventory")
    add("transform_orders", ["extract_orders"])
    add("transform_inventory", ["extract_inventory"])
    add("merge_datasets", ["transform_orders", "transform_inventory"])
    add("validate_schema", ["merge_datasets"])
    add("load_warehouse", ["validate_schema"])
    add("notify_downstream", ["load_warehouse"])

    dag.validate()
    workflows[dag.workflow_id] = dag
    return dag


@app.on_event("startup")
async def seed_and_run_demo():
    global demo_workflow_id
    dag = _seed_demo_workflow()
    demo_workflow_id = dag.workflow_id
    asyncio.create_task(dispatcher.execute_workflow(dag, default_task_executor))


@app.post("/api/v1/workflows")
async def create_workflow(tasks: List[Dict]):
    dag = DAG()
    id_map = {}
    for t in tasks:
        node = dag.add_node(t["name"])
        id_map[t["name"]] = node.task_id
    for t in tasks:
        for dep_name in t.get("dependencies", []):
            dag.nodes[id_map[t["name"]]].dependencies.append(id_map[dep_name])

    try:
        dag.validate()
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))

    workflows[dag.workflow_id] = dag
    return {"workflow_id": dag.workflow_id, "total_tasks": len(dag.nodes),
            "execution_order": KahnTopologicalSort.sort(dag)}


@app.post("/api/v1/workflows/{workflow_id}/execute")
async def execute_workflow(workflow_id: str):
    dag = workflows.get(workflow_id)
    if not dag:
        raise HTTPException(status_code=404, detail="workflow not found")
    return await dispatcher.execute_workflow(dag, default_task_executor)


@app.get("/api/v1/workflows/latest")
async def latest_workflow():
    if not demo_workflow_id:
        raise HTTPException(status_code=404, detail="no workflow seeded yet")
    return {"workflow_id": demo_workflow_id}


@app.get("/api/v1/workflows/{workflow_id}/status")
async def get_status(workflow_id: str):
    dag = workflows.get(workflow_id)
    if not dag:
        raise HTTPException(status_code=404, detail="workflow not found")
    nodes = []
    for task_id, node in dag.nodes.items():
        state = state_manager.get_state(task_id)
        nodes.append({"task_id": task_id, "name": node.name,
                       "state": state["state"] if state else "pending",
                       "retry_count": state["retry_count"] if state else 0})
    return {"workflow_id": workflow_id, "nodes": nodes}


@app.get("/api/v1/dashboard/data/{workflow_id}")
async def dashboard_data(workflow_id: str):
    dag = workflows.get(workflow_id)
    if not dag:
        raise HTTPException(status_code=404, detail="workflow not found")
    levels = KahnTopologicalSort.get_execution_levels(dag)
    nodes = []
    for task_id, node in dag.nodes.items():
        state = state_manager.get_state(task_id)
        level = next(i for i, l in enumerate(levels) if task_id in l)
        nodes.append({"id": task_id, "name": node.name, "dependencies": node.dependencies,
                       "state": state["state"] if state else "pending",
                       "retry_count": state["retry_count"] if state else 0, "level": level})
    return {"workflow_id": workflow_id, "nodes": nodes, "levels": levels}


@app.post("/api/v1/workflows/{workflow_id}/tasks/{task_id}/retry")
async def retry_task(workflow_id: str, task_id: str):
    dag = workflows.get(workflow_id)
    if not dag:
        raise HTTPException(status_code=404, detail="workflow not found")
    node = dag.get_node(task_id)
    if not node:
        raise HTTPException(status_code=404, detail="task not found")

    asyncio.create_task(
        asyncio.to_thread(
            retry_manager.execute_with_retry, task_id, workflow_id, default_task_executor, node
        )
    )
    return {"task_id": task_id, "status": "retrying"}


@app.get("/api/v1/workflows/{workflow_id}/tasks/{task_id}/history")
async def task_history(workflow_id: str, task_id: str):
    dag = workflows.get(workflow_id)
    if not dag:
        raise HTTPException(status_code=404, detail="workflow not found")
    node = dag.get_node(task_id)
    if not node:
        raise HTTPException(status_code=404, detail="task not found")
    return {"task_id": task_id, "name": node.name, "history": state_manager.get_history(task_id)}


@app.get("/dashboard/{workflow_id}", response_class=HTMLResponse)
async def dashboard(workflow_id: str):
    index = FRONTEND_DIST / "index.html"
    if index.exists():
        return HTMLResponse(index.read_text())
    return HTMLResponse("<p>Frontend build not found. Run the frontend build first.</p>", status_code=503)


@app.get("/api/v1/health")
async def health():
    return {"status": "ok", "workflows_loaded": len(workflows)}


if FRONTEND_DIST.exists():
    app.mount("/", StaticFiles(directory=str(FRONTEND_DIST), html=True), name="frontend")


if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="0.0.0.0", port=8080)
